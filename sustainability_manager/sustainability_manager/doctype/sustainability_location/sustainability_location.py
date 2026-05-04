# Copyright (c) 2026, Abhishek Shah and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class SustainabilityLocation(Document):

	def get_floor_area_m2(self):
		"""Return floor area normalized to m²."""
		if self.gross_floor_area_unit == "ft²":
			return (self.gross_floor_area or 0) * 0.092903
		return self.gross_floor_area or 0
