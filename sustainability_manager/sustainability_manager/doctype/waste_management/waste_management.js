// Copyright (c) 2026, Abhishek Shah and contributors
// For license information, please see license.txt

const DIVERTED = [
	"Recycled",
	"Composted",
	"Donated / Reused",
	"E-Waste Recycling",
	"Incinerated (Energy Recovery)",
];

frappe.ui.form.on("Waste Management", {
	refresh(frm) {
		window.sm.apply_settings_to_form(frm, {
			source_field: "waste_data_source",
			source_doctype_field: "purchase_order_reference",
		});
	},

	disposition(frm) {
		const diverted = DIVERTED.includes(frm.doc.disposition);
		frm.set_value("is_diverted", diverted ? 1 : 0);
		frm.set_value("diversion_rate", diverted ? 100 : 0);

		if (frm.doc.disposition === "Landfill") {
			frappe.msgprint({
				title: __("Landfill Waste"),
				message: __(
					"Landfill waste does not count toward LEED MR Solid Waste Management credits. Consider diversion alternatives.",
				),
				indicator: "orange",
			});
		}
	},
});
