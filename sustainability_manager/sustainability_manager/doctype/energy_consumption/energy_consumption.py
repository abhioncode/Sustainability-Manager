# Copyright (c) 2026, Abhishek Shah and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document

# Conversion factors to kWh
UNIT_TO_KWH = {
	"kWh": 1.0,
	"MWh": 1000.0,
	"GJ": 277.778,
	"MMBtu": 293.071,
	"m³ (gas)": 10.55,   # approximate for natural gas
	"L (fuel)": 10.35,   # approximate for diesel
	"kg (fuel)": 12.0,   # approximate
}


class EnergyConsumption(Document):

	def before_save(self):
		self._calc_kwh()
		self._calc_renewable_kwh()
		self._calc_eui()

	def _calc_kwh(self):
		factor = UNIT_TO_KWH.get(self.unit, 1.0)
		self.consumption_kwh = (self.consumption or 0) * factor

	def _calc_renewable_kwh(self):
		pct = self.renewable_percentage or 0
		self.renewable_kwh = (self.consumption_kwh or 0) * pct / 100

	def _calc_eui(self):
		"""EUI contribution = kWh / gross_floor_area (m²)."""
		location = frappe.get_doc("Sustainability Location", self.location)
		area_m2 = location.get_floor_area_m2()
		if area_m2 and self.consumption_kwh:
			self.eui_contribution = self.consumption_kwh / area_m2
		else:
			self.eui_contribution = 0
