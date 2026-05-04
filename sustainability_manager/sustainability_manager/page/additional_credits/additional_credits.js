// Copyright (c) 2026, Abhishek Shah and contributors
// For license information, please see license.txt

frappe.pages["additional-credits"].on_page_load = function (wrapper) {
	const page = frappe.ui.make_app_page({ parent: wrapper, title: __("Innovation & Additional Credits"), single_column: true });
	wrapper._page = new AdditionalCreditsPage(page);
};
frappe.pages["additional-credits"].on_page_show = function (wrapper) { wrapper._page && wrapper._page.refresh(); };

const ADD_CREDITS = [
	{
		code: "IN-C1-a", name: "Innovation Strategy 1", category: "IN - Innovation", points: 1, prereq: false,
		description: "Achieve exemplary performance in an existing credit, or implement an innovative strategy not addressed by the rating system.",
		fields: [
			{ key: "strategy_name", label: "Strategy / credit name", type: "data", placeholder: "e.g. Exemplary Energy Performance" },
			{ key: "strategy_type", label: "Type", type: "select", options: ["", "Exemplary Performance", "Pilot Credit", "New Innovation"] },
			{ key: "description", label: "Description of innovative approach", type: "data" },
			{ key: "measurable_outcome", label: "Measurable outcome achieved", type: "data" },
		],
		calc(d) { return d.strategy_name && d.measurable_outcome ? 1 : 0; },
	},
	{
		code: "IN-C1-b", name: "Innovation Strategy 2", category: "IN - Innovation", points: 1, prereq: false,
		description: "A second innovative strategy (up to 5 total innovation points available).",
		fields: [
			{ key: "strategy_name", label: "Strategy / credit name", type: "data" },
			{ key: "strategy_type", label: "Type", type: "select", options: ["", "Exemplary Performance", "Pilot Credit", "New Innovation"] },
			{ key: "description", label: "Description", type: "data" },
			{ key: "measurable_outcome", label: "Measurable outcome", type: "data" },
		],
		calc(d) { return d.strategy_name && d.measurable_outcome ? 1 : 0; },
	},
	{
		code: "IN-C2", name: "Sustainability Professional on Team",
		category: "IN - Innovation", points: 1, prereq: false,
		description: "At least one principal participant is a credentialed sustainability professional (e.g. LEED AP, BREEAM, or equivalent).",
		fields: [
			{ key: "professional_name", label: "Professional name", type: "data" },
			{ key: "credential_type", label: "Credential / certification", type: "data", placeholder: "e.g. LEED AP O+M, BREEAM Assessor" },
			{ key: "credential_active", label: "Credential currently active", type: "check" },
			{ key: "expiry_date", label: "Credential expiry date", type: "date" },
		],
		calc(d) { return d.professional_name && d.credential_type && d.credential_active ? 1 : 0; },
	},
	{
		code: "RP-C1-1", name: "Regional Priority Credit 1", category: "RP - Regional Priority", points: 1, prereq: false,
		description: "Earn a credit identified as a regional priority for your location. Refer to the Sustainability Settings for your regional priority list.",
		fields: [
			{ key: "credit_reference", label: "Underlying credit earned", type: "data", placeholder: "e.g. WE-C2, SS-C1" },
			{ key: "regional_reason", label: "Why this is a regional priority", type: "data" },
			{ key: "achieved", label: "Confirmed achieved", type: "check" },
		],
		calc(d) { return d.achieved ? 1 : 0; },
	},
	{
		code: "RP-C1-2", name: "Regional Priority Credit 2", category: "RP - Regional Priority", points: 1, prereq: false,
		description: "A second regional priority credit (up to 4 total RP points available).",
		fields: [
			{ key: "credit_reference", label: "Underlying credit earned", type: "data" },
			{ key: "regional_reason", label: "Why this is a regional priority", type: "data" },
			{ key: "achieved", label: "Confirmed achieved", type: "check" },
		],
		calc(d) { return d.achieved ? 1 : 0; },
	},
	{
		code: "RP-C1-3", name: "Regional Priority Credit 3", category: "RP - Regional Priority", points: 1, prereq: false,
		description: "A third regional priority credit.",
		fields: [
			{ key: "credit_reference", label: "Underlying credit earned", type: "data" },
			{ key: "regional_reason", label: "Why this is a regional priority", type: "data" },
			{ key: "achieved", label: "Confirmed achieved", type: "check" },
		],
		calc(d) { return d.achieved ? 1 : 0; },
	},
];

class AdditionalCreditsPage {
	constructor(page) {
		this.page = page; this.location = null; this.data = {};
		this._setup_filters(); this._render_shell();
		frappe.db.get_list("Sustainability Location",{limit:2,fields:["name"]}).then(r=>{if(r.length===1){this.location=r[0].name;this.location_field.set_value(r[0].name);this.load();}});
	}
	_setup_filters() {
		this.location_field = this.page.add_field({
			fieldtype: "Link", fieldname: "location", options: "Sustainability Location", label: __("Location"),
			change: () => { this.location = this.location_field.get_value(); this.location && this.load(); },
		});
		this.page.add_inner_button(__("Sustainability Settings"), () => frappe.set_route("Form", "Sustainability Settings"));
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
		let curCat = null;
		ADD_CREDITS.forEach(c => {
			if (c.category !== curCat) {
				curCat = c.category;
				const catColors = { "IN - Innovation": "#6a1b9a", "RP - Regional Priority": "#1565c0" };
				$(`<h5 style="margin:24px 0 10px;color:var(--text-muted);font-size:13px;text-transform:uppercase;letter-spacing:.05em;border-bottom:2px solid ${catColors[curCat]||"#ccc"};padding-bottom:6px;">${curCat}</h5>`).appendTo(this.$body);
			}
			this._card(c);
		});

		// Total summary
		const inPts = ADD_CREDITS.filter(c => c.category === "IN - Innovation").reduce((a,c) => a + (this.data[c.code]?.points_achieved||0), 0);
		const rpPts = ADD_CREDITS.filter(c => c.category === "RP - Regional Priority").reduce((a,c) => a + (this.data[c.code]?.points_achieved||0), 0);
		$(`<div style="background:var(--card-bg);border:1px solid var(--border-color);border-radius:8px;padding:14px 18px;margin-top:8px;display:flex;gap:20px;">
			<span style="font-size:14px;">Innovation (IN): <strong style="color:#6a1b9a;">${Math.min(inPts,5)} / 5 pts</strong></span>
			<span style="font-size:14px;">Regional Priority (RP): <strong style="color:#1565c0;">${Math.min(rpPts,4)} / 4 pts</strong></span>
		</div>`).appendTo(this.$body);
	}
	_card(credit) {
		const saved = this.data[credit.code] || {}, ad = saved.assessment_data || {}, pts = saved.points_achieved || 0;
		const catColor = credit.category.includes("Innovation") ? "#6a1b9a" : "#1565c0";
		const statusColor = pts >= credit.points ? "#27ae60" : pts > 0 ? "#f39c12" : "#e74c3c";

		const $card = $(`
			<div style="background:var(--card-bg);border:1px solid var(--border-color);border-radius:8px;margin-bottom:10px;overflow:hidden;">
				<div class="sm-hdr" style="display:flex;justify-content:space-between;align-items:center;padding:11px 16px;background:var(--subtle-fg);cursor:pointer;">
					<div style="display:flex;align-items:center;gap:10px;">
						<span style="background:${catColor};color:#fff;border-radius:4px;padding:2px 8px;font-size:11px;font-weight:700;">${credit.code}</span>
						<span style="font-weight:600;font-size:14px;">${credit.name}</span>
					</div>
					<div style="display:flex;align-items:center;gap:8px;">
						<span style="background:${statusColor};color:#fff;border-radius:12px;padding:2px 10px;font-size:12px;font-weight:600;">${pts} / ${credit.points} pts</span>
						<span class="chev" style="font-size:16px;color:var(--text-muted);">▾</span>
					</div>
				</div>
				<div class="sm-bdy" style="max-height:0;overflow:hidden;transition:max-height .3s;">
					<div style="padding:16px;">
						<p style="color:var(--text-muted);font-size:13px;margin-bottom:14px;">${credit.description}</p>
						<div class="sm-flds" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px;margin-bottom:14px;"></div>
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

		$card.find(".sm-hdr").on("click",()=>{const $b=$card.find(".sm-bdy"),open=$b.css("max-height")!=="0px";$b.css("max-height",open?"0px":"600px");$card.find(".chev").text(open?"▾":"▴");});

		const fv = {};
		credit.fields.forEach(f => {
			const val = ad[f.key] !== undefined ? ad[f.key] : "";
			const $w = $(`<div><label style="font-size:12px;color:var(--text-muted);font-weight:600;display:block;margin-bottom:4px;">${f.label}</label></div>`);
			let $i;
			if(f.type==="check"){$i=$(`<input type="checkbox">`);$i.prop("checked",!!val);}
			else if(f.type==="select"){$i=$(`<select style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;font-size:13px;background:var(--control-bg);color:var(--text-color);">`);(f.options||[]).forEach(o=>$i.append(`<option value="${o}" ${val==o?"selected":""}>${o}</option>`));}
			else{$i=$(`<input type="text" style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;font-size:13px;background:var(--control-bg);color:var(--text-color);" value="${val}" placeholder="${f.placeholder||""}">`);}
			fv[f.key]=$i;$w.append($i);$card.find(".sm-flds").append($w);
		});

		$card.find(".sm-ev").val(saved.evidence_notes||"");
		$card.find(".sm-sv").on("click",()=>{
			const vals=this._vals(credit.fields,fv),pts=credit.calc?credit.calc(vals):0;
			this._save(credit,vals,pts,$card.find(".sm-ev").val(),$card);
		});
		$card.find(".sm-fl").on("click",()=>saved.name?frappe.set_route("Form","Sustainability Credit",saved.name):frappe.msgprint(__("Save first.")));
	}
	_vals(fields,fv){const v={};fields.forEach(f=>{const $i=fv[f.key];if(!$i)return;v[f.key]=f.type==="check"?($i.prop("checked")?1:0):$i.val();});return v;}
	_save(credit,vals,pts,evidence,$card){
		const $btn=$card.find(".sm-sv").text(__("Saving…")).prop("disabled",true);
		frappe.call({method:"sustainability_manager.sustainability_manager.api.save_credit",
			args:{location:this.location,credit_code:credit.code,credit_name:credit.name,category:credit.category,points_possible:credit.points,points_achieved:pts,is_prerequisite:0,prerequisite_met:0,status:pts>=credit.points?"Achieved":pts>0?"In Progress":"Not Started",assessment_data:JSON.stringify(vals),evidence_notes:evidence},
			callback:(r)=>{$btn.text(__("Save")).prop("disabled",false);r.message&&(this.data[credit.code]=Object.assign(this.data[credit.code]||{},{name:r.message.name,assessment_data:vals,points_achieved:pts}),frappe.show_alert({message:__("{0} saved",[credit.name]),indicator:"green"}));},
			error:()=>$btn.text(__("Save")).prop("disabled",false)});
	}
}
