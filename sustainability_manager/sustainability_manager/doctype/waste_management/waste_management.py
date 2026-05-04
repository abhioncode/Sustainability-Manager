# Copyright (c) 2026, Abhishek Shah and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document

UNIT_TO_KG = {
	"kg": 1.0,
	"tonne": 1000.0,
	"lbs": 0.453592,
	"L": 1.0,  # approximate for liquid waste
}

DIVERTED_DISPOSITIONS = {
	"Recycled",
	"Composted",
	"Donated / Reused",
	"E-Waste Recycling",
	"Incinerated (Energy Recovery)",
}


class WasteManagement(Document):

	def before_save(self):
		self._calc_kg()
		self._set_diverted()

	def _calc_kg(self):
		factor = UNIT_TO_KG.get(self.unit, 1.0)
		self.quantity_kg = (self.quantity or 0) * factor

	def _set_diverted(self):
		self.is_diverted = 1 if self.disposition in DIVERTED_DISPOSITIONS else 0
		self.diversion_rate = 100.0 if self.is_diverted else 0.0
