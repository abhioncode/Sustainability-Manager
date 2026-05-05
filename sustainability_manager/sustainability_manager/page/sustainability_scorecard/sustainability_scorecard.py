# Copyright (c) 2026, Abhishek Shah and contributors
# For license information, please see license.txt

import frappe
from frappe import _


@frappe.whitelist()
def get_scorecard(location=None, year=None):
	"""
	Aggregate LEED 5.0 EBOM scores for a given location and reporting year.
	Returns a dict with category scores and credit details.
	"""
	settings = frappe.get_single("Sustainability Settings")

	if not location:
		location = settings.default_location
	if not year:
		year = settings.reporting_year or frappe.utils.now_datetime().year

	year = int(year)
	date_from = f"{year}-01-01"
	date_to = f"{year}-12-31"

	loc_doc = frappe.get_doc("Sustainability Location", location) if location else None

	result = {
		"location": location,
		"year": year,
		"leed_version": settings.leed_version or "LEED 5.0 EBOM",
		"certification_target": settings.leed_target_level,
		"categories": {},
		"total_points_possible": 110,
		"total_points_achieved": 0,
		"certification_level": None,
	}

	# --- EA: Energy & Atmosphere (38 pts) ---
	ea = _score_energy(location, date_from, date_to, settings, loc_doc)
	result["categories"]["EA"] = ea

	# --- WE: Water Efficiency (12 pts) ---
	we = _score_water(location, date_from, date_to, settings, loc_doc)
	result["categories"]["WE"] = we

	# --- MR: Materials & Resources (8 pts) ---
	mr = _score_waste(location, date_from, date_to, settings)
	result["categories"]["MR"] = mr

	# --- LT: Location & Transportation (20 pts) ---
	lt = _score_transportation(location, date_from, date_to, settings)
	result["categories"]["LT"] = lt

	# --- SS: Sustainable Sites (10 pts) ---
	ss = _score_sustainable_sites(settings)
	result["categories"]["SS"] = ss

	# --- IEQ: Indoor Environmental Quality (17 pts) ---
	ieq = _score_ieq(settings)
	result["categories"]["IEQ"] = ieq

	# --- IN: Innovation (6 pts) ---
	inn = _score_innovation()
	result["categories"]["IN"] = inn

	# --- RP: Regional Priority (4 pts) ---
	rp = _score_regional_priority(settings)
	result["categories"]["RP"] = rp

	# --- Merge manually-entered Sustainability Credit records into the scorecard ---
	_merge_manual_credits(result["categories"], location)

	# Totals
	total = sum(c["points_achieved"] for c in result["categories"].values())
	result["total_points_achieved"] = total
	result["certification_level"] = _get_certification_level(total)

	return result


def _merge_manual_credits(categories, location):
	"""
	Pulls Sustainability Credit records (entered via the LEED Credit Detail page)
	and adds them on top of the auto-calculated category scores. Each credit's
	category label looks like "EA - Energy & Atmosphere"; the leading code maps
	to the 2-3 letter category key used in the scorecard.
	"""
	if not location:
		return

	rows = frappe.get_all(
		"Sustainability Credit",
		filters={"location": location},
		fields=[
			"category", "credit_code", "credit_name",
			"points_possible", "points_achieved", "status",
			"is_prerequisite", "prerequisite_met",
		],
	)

	for r in rows:
		short_code = (r.category or "").split(" - ", 1)[0].strip()
		if short_code not in categories:
			continue
		cat = categories[short_code]

		if r.is_prerequisite:
			cat["credits"].append({
				"name": f"{r.credit_code}: {r.credit_name}",
				"max_points": 0,
				"points": 0,
				"detail": "Met" if r.prerequisite_met else "Not met",
				"status": "prerequisite",
			})
			continue

		pts = r.points_achieved or 0
		max_pts = r.points_possible or 0
		cat["points_achieved"] = min(
			cat["points_achieved"] + pts,
			cat["points_possible"],
		)
		cat["credits"].append({
			"name": f"{r.credit_code}: {r.credit_name}",
			"max_points": max_pts,
			"points": pts,
			"detail": f"Manually entered ({r.status})",
			"status": _credit_status(pts, max_pts),
		})


# ─────────────────────────────────────────────
# Category Scoring Functions
# ─────────────────────────────────────────────

def _score_energy(location, date_from, date_to, settings, loc_doc):
	credits = []
	achieved = 0
	possible = 38

	area_m2 = loc_doc.get_floor_area_m2() if loc_doc else 0

	# Pull submitted energy records
	records = frappe.get_all(
		"Energy Consumption",
		filters={"location": location, "from_date": [">=", date_from], "to_date": ["<=", date_to], "docstatus": 1},
		fields=["energy_source", "consumption_kwh", "renewable_kwh", "renewable_percentage",
				"is_sub_metered", "demand_response_event", "green_power_contract"]
	) if location else []

	total_kwh = sum(r.consumption_kwh or 0 for r in records)
	total_renewable_kwh = sum(r.renewable_kwh or 0 for r in records)
	has_sub_metering = any(r.is_sub_metered for r in records)
	has_demand_response = any(r.demand_response_event for r in records)
	has_green_power = any(r.green_power_contract for r in records)
	renewable_pct = (total_renewable_kwh / total_kwh * 100) if total_kwh else 0

	# EUI
	eui = (total_kwh / area_m2) if area_m2 else 0
	baseline_eui = settings.baseline_eui or 0
	eui_reduction_pct = ((baseline_eui - eui) / baseline_eui * 100) if baseline_eui else 0

	# Credit: Optimize Energy Performance (up to 25 pts)
	energy_pts = 0
	if eui_reduction_pct >= 5:   energy_pts = 1
	if eui_reduction_pct >= 10:  energy_pts = 3
	if eui_reduction_pct >= 15:  energy_pts = 6
	if eui_reduction_pct >= 20:  energy_pts = 9
	if eui_reduction_pct >= 25:  energy_pts = 13
	if eui_reduction_pct >= 30:  energy_pts = 17
	if eui_reduction_pct >= 35:  energy_pts = 20
	if eui_reduction_pct >= 40:  energy_pts = 23
	if eui_reduction_pct >= 45:  energy_pts = 25
	energy_pts = min(energy_pts, 25)
	achieved += energy_pts
	credits.append({
		"name": "EA Credit: Optimize Energy Performance",
		"max_points": 25,
		"points": energy_pts,
		"detail": f"EUI: {eui:.1f} kWh/m² (baseline: {baseline_eui:.1f}), {eui_reduction_pct:.1f}% reduction",
		"status": _credit_status(energy_pts, 25)
	})

	# Credit: Advanced Energy Metering (1 pt)
	meter_pts = 1 if has_sub_metering else 0
	achieved += meter_pts
	credits.append({
		"name": "EA Credit: Advanced Energy Metering",
		"max_points": 1,
		"points": meter_pts,
		"detail": "Sub-metered records present" if has_sub_metering else "No sub-metering data",
		"status": _credit_status(meter_pts, 1)
	})

	# Credit: Demand Response (2 pts)
	dr_pts = 2 if has_demand_response and (settings.demand_response_enrolled or 0) else 0
	achieved += dr_pts
	credits.append({
		"name": "EA Credit: Demand Response",
		"max_points": 2,
		"points": dr_pts,
		"detail": "Enrolled and data present" if dr_pts else "Not enrolled or no events",
		"status": _credit_status(dr_pts, 2)
	})

	# Credit: Renewable Energy & Carbon Offsets (1-5 pts)
	re_pts = 0
	if renewable_pct >= 5:   re_pts = 1
	if renewable_pct >= 15:  re_pts = 2
	if renewable_pct >= 30:  re_pts = 3
	if renewable_pct >= 60:  re_pts = 4
	if renewable_pct >= 100: re_pts = 5
	achieved += re_pts
	credits.append({
		"name": "EA Credit: Renewable Energy & Carbon Offsets",
		"max_points": 5,
		"points": re_pts,
		"detail": f"{renewable_pct:.1f}% renewable ({total_renewable_kwh:,.0f} kWh)",
		"status": _credit_status(re_pts, 5)
	})

	# Credit: Grid Harmonization (1-3 pts) — simplified
	grid_pts = 0
	if has_demand_response:
		grid_pts = 1
		if has_green_power:
			grid_pts = 2
	achieved += grid_pts
	credits.append({
		"name": "EA Credit: Grid Harmonization",
		"max_points": 3,
		"points": grid_pts,
		"detail": "Based on demand response + green power participation",
		"status": _credit_status(grid_pts, 3)
	})

	# Prerequisite flags
	credits.append({
		"name": "EA Prerequisite: Building-Level Energy Metering",
		"max_points": 0,
		"points": 0,
		"detail": "Required — ensure all energy meters are logged",
		"status": "prerequisite"
	})

	return {
		"label": "Energy & Atmosphere",
		"code": "EA",
		"points_possible": possible,
		"points_achieved": min(achieved, possible),
		"credits": credits,
		"metrics": {
			"total_kwh": total_kwh,
			"eui": eui,
			"renewable_pct": renewable_pct,
		}
	}


def _score_water(location, date_from, date_to, settings, loc_doc):
	credits = []
	achieved = 0
	possible = 12

	area_m2 = loc_doc.get_floor_area_m2() if loc_doc else 0

	records = frappe.get_all(
		"Water Usage",
		filters={"location": location, "from_date": [">=", date_from], "to_date": ["<=", date_to], "docstatus": 1},
		fields=["water_type", "usage_category", "consumption_liters", "wui_contribution"]
	) if location else []

	indoor_liters = sum(
		r.consumption_liters or 0 for r in records
		if (r.usage_category or "").startswith("Indoor")
	)
	outdoor_liters = sum(
		r.consumption_liters or 0 for r in records
		if "Irrigation" in (r.usage_category or "")
	)
	cooling_liters = sum(
		r.consumption_liters or 0 for r in records
		if "Cooling Tower" in (r.usage_category or "")
	)
	total_liters = sum(r.consumption_liters or 0 for r in records)
	wui = (total_liters / area_m2) if area_m2 else 0
	baseline_wui = settings.baseline_wui or 0
	wui_reduction_pct = ((baseline_wui - wui) / baseline_wui * 100) if baseline_wui else 0

	# Credit: Indoor Water Use Reduction (1-6 pts)
	indoor_pts = 0
	if wui_reduction_pct >= 10: indoor_pts = 1
	if wui_reduction_pct >= 20: indoor_pts = 2
	if wui_reduction_pct >= 30: indoor_pts = 3
	if wui_reduction_pct >= 40: indoor_pts = 4
	if wui_reduction_pct >= 50: indoor_pts = 5
	if wui_reduction_pct >= 60: indoor_pts = 6
	indoor_pts = min(indoor_pts, 6)
	achieved += indoor_pts
	credits.append({
		"name": "WE Credit: Indoor Water Use Reduction",
		"max_points": 6,
		"points": indoor_pts,
		"detail": f"WUI: {wui:.1f} L/m² (baseline: {baseline_wui:.1f}), {wui_reduction_pct:.1f}% reduction",
		"status": _credit_status(indoor_pts, 6)
	})

	# Credit: Outdoor Water Use Reduction (1-2 pts)
	outdoor_pts = 0
	if outdoor_liters > 0 or settings.outdoor_irrigation_tracked:
		outdoor_pts = 1 if outdoor_liters > 0 else 0
	achieved += outdoor_pts
	credits.append({
		"name": "WE Credit: Outdoor Water Use Reduction",
		"max_points": 2,
		"points": outdoor_pts,
		"detail": f"Irrigation tracked: {outdoor_liters:,.0f} L" if outdoor_liters else "No irrigation data",
		"status": _credit_status(outdoor_pts, 2)
	})

	# Credit: Cooling Tower Water Use (1-2 pts)
	cooling_pts = 2 if cooling_liters > 0 and settings.cooling_tower_tracked else (1 if settings.cooling_tower_tracked else 0)
	achieved += cooling_pts
	credits.append({
		"name": "WE Credit: Cooling Tower Water Use",
		"max_points": 2,
		"points": cooling_pts,
		"detail": f"Cooling tower: {cooling_liters:,.0f} L" if cooling_liters else "Not tracked",
		"status": _credit_status(cooling_pts, 2)
	})

	# Credit: Water Metering (1 pt)
	meter_pts = 1 if len(records) > 0 else 0
	achieved += meter_pts
	credits.append({
		"name": "WE Credit: Water Metering",
		"max_points": 1,
		"points": meter_pts,
		"detail": f"{len(records)} meter records for period",
		"status": _credit_status(meter_pts, 1)
	})

	credits.append({
		"name": "WE Prerequisite: Minimum Indoor Water Use Reduction",
		"max_points": 0,
		"points": 0,
		"detail": "Required — 20% reduction from baseline",
		"status": "prerequisite"
	})

	return {
		"label": "Water Efficiency",
		"code": "WE",
		"points_possible": possible,
		"points_achieved": min(achieved, possible),
		"credits": credits,
		"metrics": {
			"total_liters": total_liters,
			"wui": wui,
			"indoor_liters": indoor_liters,
			"cooling_liters": cooling_liters,
		}
	}


def _score_waste(location, date_from, date_to, settings):
	credits = []
	achieved = 0
	possible = 8

	records = frappe.get_all(
		"Waste Management",
		filters={"location": location, "from_date": [">=", date_from], "to_date": ["<=", date_to], "docstatus": 1},
		fields=["waste_type", "disposition", "quantity_kg", "is_diverted"]
	) if location else []

	total_kg = sum(r.quantity_kg or 0 for r in records)
	diverted_kg = sum(r.quantity_kg or 0 for r in records if r.is_diverted)
	landfill_kg = total_kg - diverted_kg
	diversion_rate = (diverted_kg / total_kg * 100) if total_kg else 0

	# Credit: Solid Waste Management - Ongoing (1-3 pts)
	waste_pts = 0
	if diversion_rate >= 40: waste_pts = 1
	if diversion_rate >= 60: waste_pts = 2
	if diversion_rate >= 80: waste_pts = 3
	achieved += waste_pts
	credits.append({
		"name": "MR Credit: Solid Waste Management – Ongoing",
		"max_points": 3,
		"points": waste_pts,
		"detail": f"Diversion rate: {diversion_rate:.1f}% ({diverted_kg:,.0f} kg diverted / {total_kg:,.0f} kg total)",
		"status": _credit_status(waste_pts, 3)
	})

	# Credit: Purchasing - Ongoing (1 pt) — check ERPNext
	purchasing_pts = _check_erpnext_sustainable_purchasing(location, date_from, date_to)
	achieved += purchasing_pts
	credits.append({
		"name": "MR Credit: Purchasing – Ongoing",
		"max_points": 1,
		"points": purchasing_pts,
		"detail": "Based on ERPNext purchase orders with sustainable product categories",
		"status": _credit_status(purchasing_pts, 1)
	})

	# Credit: Purchasing - Lamps (1 pt)
	lamp_pts = 1 if _check_lamp_waste(records) else 0
	achieved += lamp_pts
	credits.append({
		"name": "MR Credit: Purchasing – Lamps",
		"max_points": 1,
		"points": lamp_pts,
		"detail": "Low-mercury lamp waste tracked" if lamp_pts else "No lamp waste records",
		"status": _credit_status(lamp_pts, 1)
	})

	# Credit: Solid Waste Management - Facility Maintenance (1 pt)
	construction_pts = 1 if any(r.waste_type == "Construction & Demolition Debris" for r in records) else 0
	achieved += construction_pts
	credits.append({
		"name": "MR Credit: Solid Waste Management – Facility Maintenance",
		"max_points": 1,
		"points": construction_pts,
		"detail": "C&D waste tracked" if construction_pts else "No construction waste records",
		"status": _credit_status(construction_pts, 1)
	})

	credits.append({
		"name": "MR Prerequisite: Solid Waste Management Policy",
		"max_points": 0,
		"points": 0,
		"detail": "Required — document waste management policy",
		"status": "prerequisite"
	})

	return {
		"label": "Materials & Resources",
		"code": "MR",
		"points_possible": possible,
		"points_achieved": min(achieved, possible),
		"credits": credits,
		"metrics": {
			"total_kg": total_kg,
			"diverted_kg": diverted_kg,
			"diversion_rate": diversion_rate,
		}
	}


def _score_transportation(location, date_from, date_to, settings):
	credits = []
	achieved = 0
	possible = 20

	surveys = frappe.get_all(
		"Transportation Survey",
		filters={"location": location, "from_date": [">=", date_from], "to_date": ["<=", date_to]},
		fields=["primary_commute_mode", "commute_mode_category", "is_green_vehicle",
				"annual_commute_km", "annual_co2e_kg", "wfh_days_per_week"]
	) if location else []

	total_employees = len(surveys)
	alt_transport = sum(1 for s in surveys if s.commute_mode_category in ("Alternative Transportation", "Zero Emission"))
	green_vehicles = sum(1 for s in surveys if s.is_green_vehicle)
	sov_count = sum(1 for s in surveys if s.commute_mode_category == "Single Occupancy Vehicle (SOV)")

	alt_pct = (alt_transport / total_employees * 100) if total_employees else 0

	# Credit: Alternative Transportation (up to 15 pts)
	at_pts = 0
	if alt_pct >= 10:  at_pts = 1
	if alt_pct >= 15:  at_pts = 3
	if alt_pct >= 20:  at_pts = 5
	if alt_pct >= 30:  at_pts = 7
	if alt_pct >= 40:  at_pts = 9
	if alt_pct >= 50:  at_pts = 11
	if alt_pct >= 60:  at_pts = 13
	if alt_pct >= 75:  at_pts = 15
	at_pts = min(at_pts, 15)
	achieved += at_pts
	credits.append({
		"name": "LT Credit: Alternative Transportation",
		"max_points": 15,
		"points": at_pts,
		"detail": f"{alt_pct:.1f}% use alt transport ({alt_transport}/{total_employees} employees surveyed)",
		"status": _credit_status(at_pts, 15)
	})

	# Credit: Green Vehicles (1 pt)
	vehicle_employees = sum(1 for s in surveys if s.primary_commute_mode and "Car" in s.primary_commute_mode)
	green_pct = (green_vehicles / vehicle_employees * 100) if vehicle_employees else 0
	gv_pts = 1 if green_pct >= 5 else 0
	achieved += gv_pts
	credits.append({
		"name": "LT Credit: Green Vehicles",
		"max_points": 1,
		"points": gv_pts,
		"detail": f"{green_pct:.1f}% of vehicle commuters use green vehicles",
		"status": _credit_status(gv_pts, 1)
	})

	# Access to Quality Transit, Bicycle Facilities, Reduced Parking — manual (site-based)
	credits.append({
		"name": "LT Credit: Access to Quality Transit",
		"max_points": 5,
		"points": 0,
		"detail": "Manual assessment required — based on transit proximity (GIS/location data)",
		"status": "manual"
	})

	return {
		"label": "Location & Transportation",
		"code": "LT",
		"points_possible": possible,
		"points_achieved": min(achieved, possible),
		"credits": credits,
		"metrics": {
			"total_surveyed": total_employees,
			"alt_transport_pct": alt_pct,
			"green_vehicle_pct": green_pct,
		}
	}


def _score_sustainable_sites(settings):
	return {
		"label": "Sustainable Sites",
		"code": "SS",
		"points_possible": 10,
		"points_achieved": 0,
		"credits": [
			{
				"name": "SS Credits: Rainwater, Heat Island, Light Pollution, Site Mgmt",
				"max_points": 10,
				"points": 0,
				"detail": "Manual assessment required — physical site evaluation needed",
				"status": "manual"
			}
		],
		"metrics": {}
	}


def _score_ieq(settings):
	return {
		"label": "Indoor Environmental Quality",
		"code": "IEQ",
		"points_possible": 17,
		"points_achieved": 0,
		"credits": [
			{
				"name": "IEQ Credits: Lighting, Daylight, IAQ, Green Cleaning, Occupant Survey",
				"max_points": 17,
				"points": 0,
				"detail": "Manual assessment required — occupant surveys and IAQ testing needed",
				"status": "manual"
			}
		],
		"metrics": {}
	}


def _score_innovation():
	return {
		"label": "Innovation",
		"code": "IN",
		"points_possible": 6,
		"points_achieved": 0,
		"credits": [
			{
				"name": "IN Credits: Innovation Strategies + LEED AP",
				"max_points": 6,
				"points": 0,
				"detail": "Manually award innovation credits for exemplary performance or novel strategies",
				"status": "manual"
			}
		],
		"metrics": {}
	}


def _score_regional_priority(settings):
	achieved = 0
	credits = []

	if hasattr(settings, "regional_priority_credits"):
		for rp in (settings.regional_priority_credits or []):
			pts = rp.max_points if rp.achieved else 0
			achieved += pts
			credits.append({
				"name": f"RP: {rp.credit_name} ({rp.leed_category})",
				"max_points": rp.max_points,
				"points": pts,
				"detail": "Awarded" if rp.achieved else "Not yet achieved",
				"status": _credit_status(pts, rp.max_points)
			})

	if not credits:
		credits.append({
			"name": "RP Credits: Regional Priority",
			"max_points": 4,
			"points": 0,
			"detail": f"Configure regional priority credits in Settings for region: {settings.region_name or 'Not set'}",
			"status": "manual"
		})

	return {
		"label": "Regional Priority",
		"code": "RP",
		"points_possible": 4,
		"points_achieved": min(achieved, 4),
		"credits": credits,
		"metrics": {}
	}


# ─────────────────────────────────────────────
# Helper Functions
# ─────────────────────────────────────────────

def _credit_status(points, max_points):
	if points == 0:
		return "not_achieved"
	elif points >= max_points:
		return "achieved"
	else:
		return "partial"


def _get_certification_level(points):
	if points >= 80:
		return "Platinum"
	elif points >= 60:
		return "Gold"
	elif points >= 50:
		return "Silver"
	elif points >= 40:
		return "Certified"
	else:
		return "Not Certified"


def _check_erpnext_sustainable_purchasing(location, date_from, date_to):
	"""Check ERPNext purchase orders for sustainable product categories."""
	try:
		# Look for POs with items tagged as sustainable (item_group check)
		sustainable_groups = ["Sustainable Products", "Green Products", "Eco-Friendly"]
		count = frappe.db.count(
			"Purchase Order Item",
			{
				"parent": ["in", frappe.db.get_all(
					"Purchase Order",
					filters={"transaction_date": ["between", [date_from, date_to]], "docstatus": 1},
					pluck="name"
				)],
				"item_group": ["in", sustainable_groups]
			}
		)
		return 1 if count > 0 else 0
	except Exception:
		return 0


def _check_lamp_waste(records):
	"""Check if lamp waste was tracked."""
	return any(r.waste_type == "Lamps / Fluorescents" for r in records)


@frappe.whitelist()
def get_locations():
	"""Return all sustainability locations for the filter dropdown."""
	return frappe.get_all(
		"Sustainability Location",
		fields=["name", "company", "certification_status"],
		order_by="name"
	)
