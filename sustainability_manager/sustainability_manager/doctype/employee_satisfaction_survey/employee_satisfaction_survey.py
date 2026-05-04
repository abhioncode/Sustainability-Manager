# Copyright (c) 2026, Abhishek Shah and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class EmployeeSatisfactionSurvey(Document):

	def before_save(self):
		self._calc_response_rate()
		self._calc_satisfaction()

	def _calc_response_rate(self):
		eligible = self.total_employees_eligible or 0
		surveyed = self.total_surveyed or 0
		self.response_rate = (surveyed / eligible * 100) if eligible else 0

	def _calc_satisfaction(self):
		scores = [
			self.thermal_comfort_pct,
			self.acoustic_pct,
			self.visual_comfort_pct,
			self.iaq_pct,
			self.lighting_pct,
			self.overall_pct,
		]
		filled = [s for s in scores if s is not None and s > 0]
		avg = sum(filled) / len(filled) if filled else 0
		self.satisfied_pct = avg
		self.meets_threshold = 1 if avg >= 70 else 0
		self.points_achieved = 1.0 if avg >= 70 else 0.0
		self.threshold_note = (
			f"Average satisfaction {avg:.1f}% — {'meets' if avg >= 70 else 'below'} the 70% threshold for 1 point."
		)
