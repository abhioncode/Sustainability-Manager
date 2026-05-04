// Copyright (c) 2026, Abhishek Shah and contributors
// For license information, please see license.txt

frappe.pages["energy-atmosphere"].on_page_load = function (wrapper) {
	const page = frappe.ui.make_app_page({
		parent: wrapper,
		title: __("Energy & Atmosphere"),
		single_column: true,
	});
	wrapper._page = new CreditPage(page, "EA - Energy & Atmosphere", EA_CREDITS, "energy-atmosphere");
};
frappe.pages["energy-atmosphere"].on_page_show = function (wrapper) {
	wrapper._page && wrapper._page.refresh();
};

const EA_CREDITS = [
	{
		code: "EA-Prereq-1", name: "Energy Efficiency Best Management Practices",
		category: "EA - Energy & Atmosphere", points: 0, prereq: true,
		description: "Implement energy efficiency best management practices for all major systems.",
		fields: [
			{ key: "bmp_policy_adopted", label: "Best management practices policy adopted", type: "check" },
			{ key: "policy_date", label: "Date adopted", type: "date" },
			{ key: "covers_hvac", label: "Covers HVAC systems", type: "check" },
			{ key: "covers_lighting", label: "Covers lighting systems", type: "check" },
			{ key: "covers_plug_loads", label: "Covers plug loads and appliances", type: "check" },
		],
		calc(d) { return 0; },
	},
	{
		code: "EA-Prereq-4", name: "Fundamental Refrigerant Management",
		category: "EA - Energy & Atmosphere", points: 0, prereq: true,
		description: "Do not use CFC-based refrigerants in HVAC&R systems.",
		fields: [
			{ key: "no_cfc_refrigerants", label: "No CFC-based refrigerants in HVAC&R systems", type: "check" },
			{ key: "phase_out_plan", label: "Phase-out plan in place if CFCs present", type: "check" },
			{ key: "refrigerant_types", label: "Refrigerant types currently used", type: "data", placeholder: "e.g. R-410A, R-32, R-134a" },
		],
		calc(d) { return 0; },
	},
	{
		code: "EA-C5", name: "Enhanced Refrigerant Management",
		category: "EA - Energy & Atmosphere", points: 1, prereq: false,
		description: "Select refrigerants with lower global warming potential and track leakage.",
		fields: [
			{ key: "gwp_below_threshold", label: "All refrigerants have GWP < 50", type: "check" },
			{ key: "annual_leakage_pct", label: "Annual refrigerant leakage rate (%)", type: "float" },
			{ key: "leak_detection_installed", label: "Automated leak detection installed", type: "check" },
			{ key: "lccp_calculated", label: "Life-Cycle Climate Performance (LCCP) calculated", type: "check" },
		],
		calc(d) {
			const leakage = d.annual_leakage_pct || 0;
			return (d.gwp_below_threshold || leakage <= 2) ? 1 : 0;
		},
		calcNote(d) {
			const leakage = d.annual_leakage_pct || 0;
			return `Leakage rate: ${leakage}% — threshold is ≤2% for compliance`;
		},
	},
];

// ── Shared page engine (reused across all category pages) ────────────────────

class CreditPage {
	constructor(page, categoryLabel, credits, pageName) {
		this.page = page;
		this.categoryLabel = categoryLabel;
		this.credits = credits;
		this.pageName = pageName;
		this.location = null;
		this.data = {};
		this._setup_filters();
		this._render_shell();
		frappe.db.get_list("Sustainability Location",{limit:2,fields:["name"]}).then(r=>{if(r.length===1){this.location=r[0].name;this.location_field.set_value(r[0].name);this.load();}});
	}

	_setup_filters() {
		this.location_field = this.page.add_field({
			fieldtype: "Link", fieldname: "location",
			options: "Sustainability Location", label: __("Location"),
			change: () => {
				this.location = this.location_field.get_value();
				this.location && this.load();
			},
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
		const saved = this.data[credit.code] || {};
		const ad = saved.assessment_data || {};
		const pts = saved.points_achieved || 0;
		const statusColors = { "Achieved": "#27ae60", "In Progress": "#f39c12", "Not Pursuing": "#95a5a6", "Not Started": "#e74c3c" };
		const status = saved.status || "Not Started";

		const $card = $(`
			<div style="background:var(--card-bg);border:1px solid var(--border-color);border-radius:8px;margin-bottom:14px;overflow:hidden;">
				<div class="sm-hdr" style="display:flex;justify-content:space-between;align-items:center;
					padding:12px 16px;background:var(--subtle-fg);cursor:pointer;">
					<div style="display:flex;align-items:center;gap:10px;">
						<span style="background:#1a5276;color:#fff;border-radius:4px;padding:2px 8px;font-size:11px;font-weight:700;">${credit.code}</span>
						<span style="font-weight:600;font-size:14px;">${credit.name}</span>
						${credit.prereq ? '<span style="background:#6c757d;color:#fff;border-radius:4px;padding:1px 6px;font-size:10px;margin-left:4px;">PREREQ</span>' : ""}
					</div>
					<div style="display:flex;align-items:center;gap:8px;">
						${!credit.prereq
							? `<span style="background:${statusColors[status]};color:#fff;border-radius:12px;padding:2px 10px;font-size:12px;font-weight:600;">${pts} / ${credit.points} pts</span>`
							: `<span style="color:${saved.prerequisite_met ? "#27ae60" : "#e74c3c"};font-weight:700;">${saved.prerequisite_met ? "✔ Met" : "✗ Not Met"}</span>`
						}
						<span class="chev" style="font-size:16px;color:var(--text-muted);">▾</span>
					</div>
				</div>
				<div class="sm-bdy" style="max-height:0;overflow:hidden;transition:max-height .3s;">
					<div style="padding:16px;">
						<p style="color:var(--text-muted);font-size:13px;margin-bottom:14px;">${credit.description}</p>
						<div class="sm-flds" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px;margin-bottom:14px;"></div>
						${credit.calcNote ? `<div class="sm-note" style="background:#fef9e7;border-radius:6px;padding:8px 12px;font-size:12px;color:#7d6608;margin-bottom:12px;"></div>` : ""}
						<div style="display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap;">
							<div style="flex:1;min-width:200px;">
								<label style="font-size:12px;color:var(--text-muted);font-weight:600;">Evidence Notes</label>
								<textarea class="sm-ev" rows="2" style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;font-size:13px;resize:vertical;background:var(--control-bg);color:var(--text-color);" placeholder="${__("Notes, document references…")}"></textarea>
							</div>
							<div style="display:flex;flex-direction:column;gap:6px;padding-top:18px;">
								<button class="btn btn-sm btn-primary sm-sv">${__("Save")}</button>
								<a class="sm-fl" style="font-size:11px;color:#3498db;text-align:center;cursor:pointer;">${__("Open form →")}</a>
							</div>
						</div>
					</div>
				</div>
			</div>
		`).appendTo(this.$body);

		$card.find(".sm-hdr").on("click", function () {
			const $b = $card.find(".sm-bdy");
			const open = $b.css("max-height") !== "0px";
			$b.css("max-height", open ? "0px" : "900px");
			$card.find(".chev").text(open ? "▾" : "▴");
		});

		const fieldValues = {};
		const $flds = $card.find(".sm-flds");

		credit.fields.forEach((f) => {
			const val = ad[f.key] !== undefined ? ad[f.key] : "";
			const $w = $(`<div><label style="font-size:12px;color:var(--text-muted);font-weight:600;display:block;margin-bottom:4px;">${f.label}</label></div>`);
			let $i;
			if (f.type === "check") { $i = $(`<input type="checkbox">`); $i.prop("checked", !!val); }
			else if (f.type === "select") {
				$i = $(`<select style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;font-size:13px;background:var(--control-bg);color:var(--text-color);">`);
				(f.options || []).forEach(o => $i.append(`<option value="${o}" ${val == o ? "selected" : ""}>${o}</option>`));
			} else if (f.type === "date") {
				$i = $(`<input type="date" style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;font-size:13px;background:var(--control-bg);color:var(--text-color);" value="${val}">`);
			} else {
				$i = $(`<input type="${["float","int"].includes(f.type) ? "number" : "text"}" style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;font-size:13px;background:var(--control-bg);color:var(--text-color);" value="${val}" placeholder="${f.placeholder||""}" ${f.type==="float"?'step="0.01"':""}>`);
			}
			fieldValues[f.key] = $i;
			$w.append($i);
			$flds.append($w);
			$i.on("change input", () => {
				if (credit.calcNote) {
					const v = this._vals(credit.fields, fieldValues);
					$card.find(".sm-note").text(credit.calcNote(v));
				}
			});
		});

		$card.find(".sm-ev").val(saved.evidence_notes || "");
		if (credit.calcNote) $card.find(".sm-note").text(credit.calcNote(ad));

		$card.find(".sm-sv").on("click", () => {
			const vals = this._vals(credit.fields, fieldValues);
			const pts = credit.calc ? credit.calc(vals) : 0;
			const prereqMet = credit.prereq ? (vals[credit.fields[0]?.key] ? 1 : 0) : 0;
			this._save(credit, vals, pts, prereqMet, $card.find(".sm-ev").val(), $card);
		});

		$card.find(".sm-fl").on("click", () => {
			saved.name ? frappe.set_route("Form", "Sustainability Credit", saved.name)
				: frappe.msgprint(__("Save first to open the full form."));
		});
	}

	_vals(fields, fv) {
		const v = {};
		fields.forEach(f => {
			const $i = fv[f.key];
			if (!$i) return;
			if (f.type === "check") v[f.key] = $i.prop("checked") ? 1 : 0;
			else if (f.type === "float") v[f.key] = parseFloat($i.val()) || 0;
			else if (f.type === "int") v[f.key] = parseInt($i.val()) || 0;
			else v[f.key] = $i.val();
		});
		return v;
	}

	_save(credit, vals, pts, prereqMet, evidence, $card) {
		const $btn = $card.find(".sm-sv").text(__("Saving…")).prop("disabled", true);
		frappe.call({
			method: "sustainability_manager.sustainability_manager.api.save_credit",
			args: {
				location: this.location,
				credit_code: credit.code, credit_name: credit.name, category: credit.category,
				points_possible: credit.points, points_achieved: pts,
				is_prerequisite: credit.prereq ? 1 : 0, prerequisite_met: prereqMet,
				status: pts >= credit.points && !credit.prereq ? "Achieved" : pts > 0 ? "In Progress" : "Not Started",
				assessment_data: JSON.stringify(vals), evidence_notes: evidence,
			},
			callback: (r) => {
				$btn.text(__("Save")).prop("disabled", false);
				if (r.message) {
					this.data[credit.code] = Object.assign(this.data[credit.code] || {}, { name: r.message.name, assessment_data: vals, points_achieved: pts });
					frappe.show_alert({ message: __("{0} saved", [credit.name]), indicator: "green" });
				}
			},
			error: () => $btn.text(__("Save")).prop("disabled", false),
		});
	}
}
