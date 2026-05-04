# Copyright (c) 2026, Abhishek Shah and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document

# Conversion factors to Liters
UNIT_TO_LITERS = {
	"L": 1.0,
	"m³": 1000.0,
	"Gal (US)": 3.78541,
	"Gal (UK)": 4.54609,
}


class WaterUsage(Document):

	def before_save(self):
		self._calc_liters()
		self._calc_wui()

	def _calc_liters(self):
		factor = UNIT_TO_LITERS.get(self.unit, 1.0)
		self.consumption_liters = (self.consumption or 0) * factor

	def _calc_wui(self):
		"""WUI contribution = Liters / gross_floor_area (m²)."""
		location = frappe.get_doc("Sustainability Location", self.location)
		area_m2 = location.get_floor_area_m2()
		if area_m2 and self.consumption_liters:
			self.wui_contribution = self.consumption_liters / area_m2
		else:
			self.wui_contribution = 0
