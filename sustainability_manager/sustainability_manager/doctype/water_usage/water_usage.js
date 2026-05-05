// Copyright (c) 2026, Abhishek Shah and contributors
// For license information, please see license.txt

frappe.ui.form.on("Water Usage", {
	refresh(frm) {
		frm.trigger("toggle_categories");
		window.sm.apply_settings_to_form(frm, {
			source_field: "water_data_source",
			source_doctype_field: "invoice_reference",
		});
	},

	usage_category(frm) {
		frm.trigger("toggle_categories");
	},

	toggle_categories(frm) {
		// Cooling tower & irrigation categories hint at specific WE credits
		const cat = frm.doc.usage_category || "";
		if (cat === "Cooling Tower") {
			frm.dashboard.set_headline_alert(
				__("Cooling Tower data contributes to WE Credit: Cooling Tower Water Use (2 pts)"),
			);
		} else if (cat === "Outdoor - Irrigation") {
			frm.dashboard.set_headline_alert(
				__("Irrigation data contributes to WE Credit: Outdoor Water Use Reduction (2 pts)"),
			);
		}
	},
});
