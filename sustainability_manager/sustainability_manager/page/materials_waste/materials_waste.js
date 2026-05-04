// Copyright (c) 2026, Abhishek Shah and contributors
// For license information, please see license.txt

frappe.pages["materials-waste"].on_page_load = function (wrapper) {
	const page = frappe.ui.make_app_page({ parent: wrapper, title: __("Materials & Resources"), single_column: true });
	wrapper._page = new CreditPage(page, "MR - Materials & Resources", MR_CREDITS, "materials-waste");
};
frappe.pages["materials-waste"].on_page_show = function (wrapper) { wrapper._page && wrapper._page.refresh(); };

const MR_CREDITS = [
	{
		code: "MR-Prereq-1", name: "Purchasing Policy",
		category: "MR - Materials & Resources", points: 0, prereq: true,
		description: "Establish a purchasing policy for ongoing consumables, lamps, and facility improvements.",
		fields: [
			{ key: "policy_adopted", label: "Purchasing policy adopted", type: "check" },
			{ key: "policy_date", label: "Date adopted", type: "date" },
			{ key: "covers_consumables", label: "Covers ongoing consumables", type: "check" },
			{ key: "covers_lamps", label: "Covers lamps and lighting", type: "check" },
			{ key: "covers_facility", label: "Covers facility maintenance and renovations", type: "check" },
		],
		calc() { return 0; },
	},
	{
		code: "MR-Prereq-2", name: "Solid Waste Management Policy",
		category: "MR - Materials & Resources", points: 0, prereq: true,
		description: "Establish a solid waste management policy for ongoing consumables and facility maintenance.",
		fields: [
			{ key: "waste_policy_adopted", label: "Solid waste management policy adopted", type: "check" },
			{ key: "waste_policy_date", label: "Date adopted", type: "date" },
			{ key: "recycling_program", label: "Recycling program in place", type: "check" },
			{ key: "waste_tracking", label: "Waste generation tracked", type: "check" },
		],
		calc() { return 0; },
	},
	{
		code: "MR-C1", name: "Purchasing – Ongoing Consumables",
		category: "MR - Materials & Resources", points: 1, prereq: false,
		description: "Purchase ongoing consumables (paper, toner, binders) that meet sustainability criteria.",
		fields: [
			{ key: "total_purchases_value", label: "Total consumable purchases value (reporting period)", type: "float" },
			{ key: "sustainable_purchases_value", label: "Value meeting sustainability criteria", type: "float" },
			{ key: "criteria_used", label: "Criteria applied", type: "data", placeholder: "e.g. FSC, recycled content ≥30%, Energy Star" },
		],
		calc(d) {
			const total = d.total_purchases_value || 0;
			const sust = d.sustainable_purchases_value || 0;
			return total > 0 && (sust / total) >= 0.40 ? 1 : 0;
		},
		calcNote(d) {
			const total = d.total_purchases_value || 0;
			const sust = d.sustainable_purchases_value || 0;
			const pct = total > 0 ? ((sust / total) * 100).toFixed(1) : "0";
			return `${pct}% sustainable — need ≥40% by cost to earn 1 point`;
		},
	},
	{
		code: "MR-C2", name: "Purchasing – Lamps",
		category: "MR - Materials & Resources", points: 1, prereq: false,
		description: "Purchase lamps with low mercury content. Eliminate all fluorescent/mercury lamps.",
		fields: [
			{ key: "no_mercury_lamps", label: "No mercury-containing lamps in use", type: "check" },
			{ key: "all_led", label: "Fully converted to LED", type: "check" },
			{ key: "mercury_lamps_remaining", label: "Number of mercury-containing lamps remaining", type: "int" },
		],
		calc(d) { return (d.no_mercury_lamps || d.all_led) ? 1 : 0; },
	},
	{
		code: "MR-C3", name: "Purchasing – Facility Maintenance & Renovations",
		category: "MR - Materials & Resources", points: 1, prereq: false,
		description: "Purchase sustainable products for facility maintenance, renovations, and additions.",
		fields: [
			{ key: "facility_purchases_value", label: "Total facility maintenance purchase value", type: "float" },
			{ key: "sustainable_facility_value", label: "Value meeting sustainability criteria", type: "float" },
			{ key: "criteria_used", label: "Criteria applied", type: "data", placeholder: "e.g. EPD, recycled content, certified wood" },
		],
		calc(d) {
			const total = d.facility_purchases_value || 0;
			const sust = d.sustainable_facility_value || 0;
			return total > 0 && (sust / total) >= 0.45 ? 1 : 0;
		},
		calcNote(d) {
			const total = d.facility_purchases_value || 0;
			const sust = d.sustainable_facility_value || 0;
			const pct = total > 0 ? ((sust / total) * 100).toFixed(1) : "0";
			return `${pct}% sustainable — need ≥45% by cost to earn 1 point`;
		},
	},
];

// ── Shared engine (same as energy-atmosphere, included inline) ───────────────

class CreditPage {
	constructor(page, categoryLabel, credits) {
		this.page = page; this.categoryLabel = categoryLabel; this.credits = credits;
		this.location = null; this.data = {};
		this._setup_filters(); this._render_shell();
		frappe.db.get_list("Sustainability Location",{limit:2,fields:["name"]}).then(r=>{if(r.length===1){this.location=r[0].name;this.location_field.set_value(r[0].name);this.load();}});
	}
	_setup_filters() {
		this.location_field = this.page.add_field({
			fieldtype: "Link", fieldname: "location", options: "Sustainability Location", label: __("Location"),
			change: () => { this.location = this.location_field.get_value(); this.location && this.load(); },
		});
		this.page.add_inner_button(__("View Scorecard"), () => frappe.set_route("sustainability-scorecard"));
	}
	_render_shell() {
		this.$body = $(`<div style="padding:16px;"></div>`).appendTo(this.page.main);
		this.$body.html(`<div class="text-muted text-center" style="padding:60px;">${__("Select a location to view credits")}</div>`);
	}
	refresh() { if (this.location) this.load(); }
	load() {
		frappe.call({
			method: "sustainability_manager.sustainability_manager.api.get_credits",
			args: { location: this.location },
			callback: (r) => { this.data = r.message || {}; this._render(); },
		});
	}
	_render() {
		this.$body.empty();
		this.credits.forEach(c => this._card(c));
	}
	_card(credit) {
		const saved = this.data[credit.code] || {}, ad = saved.assessment_data || {}, pts = saved.points_achieved || 0;
		const statusColors = { "Achieved": "#27ae60", "In Progress": "#f39c12", "Not Pursuing": "#95a5a6", "Not Started": "#e74c3c" };
		const status = saved.status || "Not Started";
		const hdrColor = "#6d4c41";

		const $card = $(`
			<div style="background:var(--card-bg);border:1px solid var(--border-color);border-radius:8px;margin-bottom:14px;overflow:hidden;">
				<div class="sm-hdr" style="display:flex;justify-content:space-between;align-items:center;padding:12px 16px;background:var(--subtle-fg);cursor:pointer;">
					<div style="display:flex;align-items:center;gap:10px;">
						<span style="background:${hdrColor};color:#fff;border-radius:4px;padding:2px 8px;font-size:11px;font-weight:700;">${credit.code}</span>
						<span style="font-weight:600;font-size:14px;">${credit.name}</span>
						${credit.prereq ? '<span style="background:#6c757d;color:#fff;border-radius:4px;padding:1px 6px;font-size:10px;margin-left:4px;">PREREQ</span>' : ""}
					</div>
					<div style="display:flex;align-items:center;gap:8px;">
						${!credit.prereq ? `<span style="background:${statusColors[status]};color:#fff;border-radius:12px;padding:2px 10px;font-size:12px;font-weight:600;">${pts} / ${credit.points} pts</span>`
							: `<span style="color:${saved.prerequisite_met ? "#27ae60" : "#e74c3c"};font-weight:700;">${saved.prerequisite_met ? "✔ Met" : "✗ Not Met"}</span>`}
						<span class="chev" style="font-size:16px;color:var(--text-muted);">▾</span>
					</div>
				</div>
				<div class="sm-bdy" style="max-height:0;overflow:hidden;transition:max-height .3s;">
					<div style="padding:16px;">
						<p style="color:var(--text-muted);font-size:13px;margin-bottom:14px;">${credit.description}</p>
						<div class="sm-flds" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px;margin-bottom:14px;"></div>
						${credit.calcNote ? `<div class="sm-note" style="background:#fef9e7;border-radius:6px;padding:8px 12px;font-size:12px;color:#7d6608;margin-bottom:12px;"></div>` : ""}
						<div style="display:flex;gap:10px;align-items:flex-start;">
							<div style="flex:1;">
								<label style="font-size:12px;color:var(--text-muted);font-weight:600;">Evidence Notes</label>
								<textarea class="sm-ev" rows="2" style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;font-size:13px;resize:vertical;background:var(--control-bg);color:var(--text-color);"></textarea>
							</div>
							<div style="display:flex;flex-direction:column;gap:6px;padding-top:18px;">
								<button class="btn btn-sm btn-primary sm-sv">${__("Save")}</button>
								<a class="sm-fl" style="font-size:11px;color:#3498db;text-align:center;cursor:pointer;">${__("Open form →")}</a>
							</div>
						</div>
					</div>
				</div>
			</div>`).appendTo(this.$body);

		$card.find(".sm-hdr").on("click", function () {
			const $b = $card.find(".sm-bdy"), open = $b.css("max-height") !== "0px";
			$b.css("max-height", open ? "0px" : "900px");
			$card.find(".chev").text(open ? "▾" : "▴");
		});

		const fv = {};
		credit.fields.forEach((f) => {
			const val = ad[f.key] !== undefined ? ad[f.key] : "";
			const $w = $(`<div><label style="font-size:12px;color:var(--text-muted);font-weight:600;display:block;margin-bottom:4px;">${f.label}</label></div>`);
			let $i;
			if (f.type === "check") { $i = $(`<input type="checkbox">`); $i.prop("checked", !!val); }
			else { $i = $(`<input type="${["float","int"].includes(f.type)?"number":"text"}" style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;font-size:13px;background:var(--control-bg);color:var(--text-color);" value="${val}" placeholder="${f.placeholder||""}" ${f.type==="float"?'step="0.01"':""} >`); }
			fv[f.key] = $i; $w.append($i); $card.find(".sm-flds").append($w);
			$i.on("change input", () => credit.calcNote && $card.find(".sm-note").text(credit.calcNote(this._vals(credit.fields, fv))));
		});

		$card.find(".sm-ev").val(saved.evidence_notes || "");
		if (credit.calcNote) $card.find(".sm-note").text(credit.calcNote(ad));

		$card.find(".sm-sv").on("click", () => {
			const vals = this._vals(credit.fields, fv), pts = credit.calc ? credit.calc(vals) : 0;
			this._save(credit, vals, pts, credit.prereq ? (vals[credit.fields[0]?.key] ? 1 : 0) : 0, $card.find(".sm-ev").val(), $card);
		});
		$card.find(".sm-fl").on("click", () => saved.name ? frappe.set_route("Form", "Sustainability Credit", saved.name) : frappe.msgprint(__("Save first.")));
	}
	_vals(fields, fv) {
		const v = {};
		fields.forEach(f => { const $i = fv[f.key]; if (!$i) return; v[f.key] = f.type==="check" ? ($i.prop("checked")?1:0) : (f.type==="float"?parseFloat($i.val())||0 : f.type==="int"?parseInt($i.val())||0 : $i.val()); });
		return v;
	}
	_save(credit, vals, pts, prereqMet, evidence, $card) {
		const $btn = $card.find(".sm-sv").text(__("Saving…")).prop("disabled", true);
		frappe.call({
			method: "sustainability_manager.sustainability_manager.api.save_credit",
			args: { location: this.location, credit_code: credit.code, credit_name: credit.name, category: credit.category, points_possible: credit.points, points_achieved: pts, is_prerequisite: credit.prereq?1:0, prerequisite_met: prereqMet, status: pts>=credit.points&&!credit.prereq?"Achieved":pts>0?"In Progress":"Not Started", assessment_data: JSON.stringify(vals), evidence_notes: evidence },
			callback: (r) => { $btn.text(__("Save")).prop("disabled", false); r.message && (this.data[credit.code]=Object.assign(this.data[credit.code]||{},{name:r.message.name,assessment_data:vals,points_achieved:pts}), frappe.show_alert({message:__("{0} saved",[credit.name]),indicator:"green"})); },
			error: () => $btn.text(__("Save")).prop("disabled", false),
		});
	}
}
