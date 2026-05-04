# Copyright (c) 2026, Abhishek Shah and contributors
# For license information, please see license.txt

"""
Shared API for Sustainability Credit pages.
All category pages (Sustainable Sites, Indoor Environment, etc.) call these
endpoints to upsert / fetch Sustainability Credit records.
"""

import json

import frappe
from frappe import _
from frappe.utils import today


# ─────────────────────────────────────────────
# Credit CRUD
# ─────────────────────────────────────────────

@frappe.whitelist()
def save_credit(
	location,
	credit_code,
	credit_name,
	category,
	points_possible,
	points_achieved,
	is_prerequisite=0,
	prerequisite_met=0,
	status="Not Started",
	assessment_data=None,
	evidence_notes=None,
):
	"""
	Upsert a Sustainability Credit for a given location + credit_code.
	Called by all category pages on save.
	"""
	existing = frappe.db.get_value(
		"Sustainability Credit",
		{"location": location, "credit_code": credit_code},
		"name",
	)

	if existing:
		doc = frappe.get_doc("Sustainability Credit", existing)
	else:
		doc = frappe.new_doc("Sustainability Credit")
		doc.location = location
		doc.credit_code = credit_code

	doc.credit_name = credit_name
	doc.category = category
	doc.points_possible = float(points_possible or 0)
	doc.points_achieved = float(points_achieved or 0)
	doc.is_prerequisite = int(is_prerequisite)
	doc.prerequisite_met = int(prerequisite_met)
	doc.status = status
	doc.assessment_data = (
		json.dumps(assessment_data, ensure_ascii=False)
		if isinstance(assessment_data, dict)
		else (assessment_data or "")
	)
	doc.evidence_notes = evidence_notes or ""
	doc.reviewed_by = frappe.session.user
	doc.review_date = today()

	doc.save(ignore_permissions=False)
	frappe.db.commit()
	return {"name": doc.name, "status": doc.status, "points_achieved": doc.points_achieved}


@frappe.whitelist()
def get_credits(location, category=None):
	"""
	Return all Sustainability Credit records for a location,
	optionally filtered by category. Returns a dict keyed by credit_code.
	"""
	filters = {"location": location}
	if category:
		filters["category"] = category

	rows = frappe.get_all(
		"Sustainability Credit",
		filters=filters,
		fields=[
			"name", "credit_code", "credit_name", "category",
			"points_possible", "points_achieved", "status",
			"is_prerequisite", "prerequisite_met",
			"assessment_data", "evidence_notes",
			"review_date", "reviewed_by",
		],
	)

	result = {}
	for r in rows:
		try:
			r.assessment_data = json.loads(r.assessment_data) if r.assessment_data else {}
		except (json.JSONDecodeError, TypeError):
			r.assessment_data = {}
		result[r.credit_code] = r

	return result


# ─────────────────────────────────────────────
# Scorecard aggregation (used by scorecard page)
# ─────────────────────────────────────────────

@frappe.whitelist()
def get_credit_summary(location):
	"""
	Returns total points achieved per category from Sustainability Credit,
	and satisfaction survey points for IEQ-C9.
	Used by the scorecard to fill in action-based categories.
	"""
	rows = frappe.get_all(
		"Sustainability Credit",
		filters={"location": location},
		fields=["category", "credit_code", "is_prerequisite", "points_achieved", "status"],
	)

	summary = {}
	for r in rows:
		cat = r.category
		if cat not in summary:
			summary[cat] = {"points": 0, "credits": [], "unmet_prereqs": []}
		if r.is_prerequisite:
			if r.status != "Achieved":
				summary[cat]["unmet_prereqs"].append(r.credit_code)
		else:
			summary[cat]["points"] += r.points_achieved or 0
			summary[cat]["credits"].append(r.credit_code)

	# IEQ-C9: Employee Satisfaction Survey (most recent submitted for this location)
	survey = frappe.db.get_value(
		"Employee Satisfaction Survey",
		{"location": location, "docstatus": 1},
		["points_achieved", "satisfied_pct", "survey_period"],
		order_by="to_date desc",
		as_dict=True,
	)
	if survey:
		ieq_key = "IEQ - Indoor Environmental Quality"
		if ieq_key not in summary:
			summary[ieq_key] = {"points": 0, "credits": [], "unmet_prereqs": []}
		summary[ieq_key]["points"] += survey.points_achieved or 0
		summary[ieq_key]["satisfaction_survey"] = survey

	return summary


@frappe.whitelist()
def get_locations():
	"""Return all sustainability locations for filter dropdowns."""
	return frappe.get_all(
		"Sustainability Location",
		fields=["name", "company", "certification_status", "gross_floor_area", "gross_floor_area_unit"],
		order_by="name",
	)
