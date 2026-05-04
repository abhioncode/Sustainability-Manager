# Copyright (c) 2026, Abhishek Shah and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class GhgEntry(Document):

	def before_save(self):
		self._calc_co2e()

	def _calc_co2e(self):
		qty = self.quantity or 0
		factor = self.emission_factor or 0
		self.co2e_kg = qty * factor
		self.co2e_tonnes = self.co2e_kg / 1000


def post_ghg_entry(location, company, entry_date, scope, ghg_category,
                   activity_description, quantity, unit, emission_factor,
                   emission_factor_source, direction="Emission",
                   source_doctype=None, source_document=None):
	"""
	Helper called by other doctypes (Energy Consumption, Transportation Survey, etc.)
	to automatically post a GHG ledger entry.
	"""
	doc = frappe.new_doc("GHG Entry")
	doc.update({
		"location": location,
		"company": company,
		"entry_date": entry_date,
		"scope": scope,
		"ghg_category": ghg_category,
		"direction": direction,
		"activity_description": activity_description,
		"quantity": quantity,
		"unit": unit,
		"emission_factor": emission_factor,
		"emission_factor_source": emission_factor_source or "Manual",
		"source_doctype": source_doctype,
		"source_document": source_document,
	})
	doc.insert(ignore_permissions=True)
	return doc.name
