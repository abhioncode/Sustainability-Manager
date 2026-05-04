# Copyright (c) 2026, Abhishek Shah and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document

# Modes that count as Alternative Transportation for LEED LT
ALT_TRANSPORT_MODES = {
	"Carpool",
	"Bus / Public Transit",
	"Train / Metro / Rail",
	"Cycling / Bicycle",
	"Walking",
	"Work From Home (Full Time)",
}

ZERO_EMISSION_MODES = {
	"Cycling / Bicycle",
	"Walking",
	"Private Car - Electric / Hybrid",
}

# Average CO2e per km by mode (g/km) — IPCC defaults
DEFAULT_CO2E = {
	"Private Car - Petrol/Diesel": 170,
	"Private Car - Electric / Hybrid": 70,
	"Carpool": 85,        # shared, halved
	"Bus / Public Transit": 55,
	"Train / Metro / Rail": 35,
	"Cycling / Bicycle": 0,
	"Walking": 0,
	"Motorcycle": 103,
	"Work From Home (Full Time)": 0,
	"Other": 120,
}

WORK_WEEKS_PER_YEAR = 50


class TransportationSurvey(Document):

	def before_save(self):
		self._set_co2e_default()
		self._calc_annual_metrics()
		self._classify_mode()
		self._set_green_vehicle()

	def _set_co2e_default(self):
		if not self.vehicle_co2e_g_per_km and self.primary_commute_mode:
			self.vehicle_co2e_g_per_km = DEFAULT_CO2E.get(self.primary_commute_mode, 120)

	def _calc_annual_metrics(self):
		distance = self.commute_distance_km or 0
		office_days = self.work_days_per_week or 5
		co2e_per_km = self.vehicle_co2e_g_per_km or 0

		# WFH days reduce commute
		effective_days = office_days - (self.wfh_days_per_week or 0)
		effective_days = max(effective_days, 0)

		annual_km = distance * 2 * effective_days * WORK_WEEKS_PER_YEAR
		self.annual_commute_km = annual_km
		self.annual_co2e_kg = (annual_km * co2e_per_km) / 1000  # g → kg

	def _classify_mode(self):
		mode = self.primary_commute_mode or ""
		if mode in ZERO_EMISSION_MODES:
			self.commute_mode_category = "Zero Emission"
		elif mode in ALT_TRANSPORT_MODES:
			self.commute_mode_category = "Alternative Transportation"
		else:
			self.commute_mode_category = "Single Occupancy Vehicle (SOV)"

	def _set_green_vehicle(self):
		try:
			threshold = frappe.db.get_single_value(
				"Sustainability Settings", "green_vehicle_threshold_co2"
			) or 50
		except Exception:
			threshold = 50

		co2e = self.vehicle_co2e_g_per_km or 9999
		self.is_green_vehicle = 1 if co2e <= threshold else 0
