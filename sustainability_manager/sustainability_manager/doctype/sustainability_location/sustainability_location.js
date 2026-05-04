// Copyright (c) 2026, Abhishek Shah and contributors
// For license information, please see license.txt

frappe.ui.form.on("Sustainability Location", {
	refresh(frm) {
		if (!frm.is_new()) {
			frm.add_custom_button(__("View Scorecard"), () => {
				frappe.set_route("leed-scorecard", { location: frm.doc.name });
			}, __("Actions"));

			frm.add_custom_button(__("Energy Consumption"), () => {
				frappe.set_route("List", "Energy Consumption", { location: frm.doc.name });
			}, __("View Data"));

			frm.add_custom_button(__("Water Usage"), () => {
				frappe.set_route("List", "Water Usage", { location: frm.doc.name });
			}, __("View Data"));

			frm.add_custom_button(__("Waste Management"), () => {
				frappe.set_route("List", "Waste Management", { location: frm.doc.name });
			}, __("View Data"));
		}
	},

	branch(frm) {
		if (frm.doc.branch && !frm.doc.location_name) {
			frm.set_value("location_name", frm.doc.branch);
		}
	}
});
