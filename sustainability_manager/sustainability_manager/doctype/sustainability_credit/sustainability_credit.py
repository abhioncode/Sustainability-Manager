# Copyright (c) 2026, Abhishek Shah and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class SustainabilityCredit(Document):

	def before_save(self):
		# Auto-set status based on points / prerequisite
		if self.is_prerequisite:
			if self.prerequisite_met:
				self.status = "Achieved"
				self.points_achieved = 0  # prereqs have no points
			elif self.status == "Achieved":
				self.status = "In Progress"
		else:
			if self.points_achieved and self.points_achieved >= self.points_possible:
				self.status = "Achieved"
			elif self.points_achieved and self.points_achieved > 0:
				self.status = "In Progress"
