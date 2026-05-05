// Copyright (c) 2026, Abhishek Shah and contributors
// For license information, please see license.txt

frappe.ui.form.on("Energy Consumption", {
	refresh(frm) {
		frm.trigger("set_renewable_fields");
		window.sm.apply_settings_to_form(frm, {
			source_field: "energy_data_source",
			source_doctype_field: "invoice_reference",
			sub_meter_field: "is_sub_metered",
			renewable_section: "renewable_section",
			demand_response_field: "demand_response_event",
		});
	},

	energy_source(frm) {
		// Auto-set renewable % for on-site renewables
		if (frm.doc.energy_source && frm.doc.energy_source.includes("Renewable")) {
			frm.set_value("renewable_percentage", 100);
		}
	},

	consumption(frm) {
		frm.trigger("calc_renewable");
	},

	renewable_percentage(frm) {
		frm.trigger("set_renewable_fields");
		frm.trigger("calc_renewable");
	},

	set_renewable_fields(frm) {
		const show = (frm.doc.energy_source || "").includes("Electricity");
		frm.toggle_display(
			["renewable_percentage", "renewable_kwh", "green_power_contract", "demand_response_event"],
			show,
		);
	},

	calc_renewable(frm) {
		const pct = frm.doc.renewable_percentage || 0;
		const kwh = frm.doc.consumption_kwh || 0;
		frm.set_value("renewable_kwh", kwh * pct / 100);
	},
});
