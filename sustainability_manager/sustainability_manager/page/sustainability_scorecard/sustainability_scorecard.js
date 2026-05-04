// Copyright (c) 2026, Abhishek Shah and contributors
// For license information, please see license.txt

frappe.pages["sustainability-scorecard"].on_page_load = function (wrapper) {
	const page = frappe.ui.make_app_page({ parent: wrapper, title: "Sustainability Scorecard", single_column: true });
	wrapper.leed_scorecard = new SustainabilityScorecard(page);
};
frappe.pages["sustainability-scorecard"].on_page_show = function (wrapper) {
	wrapper.leed_scorecard && wrapper.leed_scorecard.refresh();
};

// Category metadata — ordered outer→inner by max points (matches chart rings)
const CAT_META = [
	{ code: "EA",  label: "Energy & Atmosphere",  max: 38, color: "#f39c12" },
	{ code: "LT",  label: "Location & Transport", max: 20, color: "#1abc9c" },
	{ code: "IEQ", label: "Indoor Environment",   max: 17, color: "#5c6bc0" },
	{ code: "WE",  label: "Water Efficiency",     max: 12, color: "#3498db" },
	{ code: "SS",  label: "Sustainable Sites",    max: 10, color: "#27ae60" },
	{ code: "MR",  label: "Materials & Resources",max: 8,  color: "#8d6e63" },
	{ code: "IN",  label: "Innovation",           max: 6,  color: "#9b59b6" },
	{ code: "RP",  label: "Regional Priority",    max: 4,  color: "#2980b9" },
];

class SustainabilityScorecard {
	constructor(page) {
		this.page = page;
		this.location = null;
		this.year = new Date().getFullYear();
		this._setup_filters();
		this.$container = $(`<div style="padding:16px;max-width:1100px;"></div>`).appendTo(this.page.main);
		// Auto-select if only one location exists
		frappe.db.get_list("Sustainability Location", { limit: 2, fields: ["name"] }).then(rows => {
			if (rows.length === 1) {
				this.location = rows[0].name;
				this.location_filter.set_value(rows[0].name);
			}
			this.refresh();
		});
	}

	_setup_filters() {
		const cur = new Date().getFullYear();
		const years = Array.from({ length: 11 }, (_, i) => cur - i);

		this.location_filter = this.page.add_field({
			fieldtype: "Link", fieldname: "location", options: "Sustainability Location", label: __("Location"),
			change: () => { this.location = this.location_filter.get_value(); this.refresh(); },
		});
		this.year_filter = this.page.add_field({
			fieldtype: "Select", fieldname: "year", label: __("Reporting Year"),
			options: years.join("\n"), default: cur,
			change: () => { this.year = this.year_filter.get_value(); this.refresh(); },
		});
		this.page.add_inner_button(__("Export PDF"), () => window.print());
		this.page.add_inner_button(__("Sustainability Settings"), () => frappe.set_route("Form", "Sustainability Settings"));
	}

	refresh() {
		if (!this.location) {
			this.$container.html(`<div class="text-muted text-center" style="padding:60px;">${__("Select a location to view the scorecard")}</div>`);
			return;
		}
		this.$container.html(`<div class="text-center text-muted" style="padding:60px;">${frappe.utils.icon("loading")} ${__("Loading scorecard…")}</div>`);
		frappe.call({
			method: "sustainability_manager.sustainability_manager.page.sustainability_scorecard.sustainability_scorecard.get_scorecard",
			args: { location: this.location || "", year: this.year || new Date().getFullYear() },
			callback: (r) => { if (r.message) this._render(r.message); },
		});
	}

	_render(data) {
		this.$container.empty();
		this._render_hero(data);
		this._render_category_cards(data);
	}

	// ── Hero card (chart + summary) ──────────────────────────────────────────
	_render_hero(data) {
		const pts    = data.total_points_achieved;
		const total  = data.total_points_possible;
		const level  = data.certification_level;
		const pct    = Math.min((pts / total) * 100, 100).toFixed(1);

		const levelColors = {
			Platinum:        { bar: "#9b59b6", badge: "#6c3483" },
			Gold:            { bar: "#f39c12", badge: "#d68910" },
			Silver:          { bar: "#95a5a6", badge: "#717d7e" },
			Certified:       { bar: "#27ae60", badge: "#1e8449" },
			"Not Certified": { bar: "#e74c3c", badge: "#c0392b" },
		};
		const lc = levelColors[level] || levelColors["Not Certified"];

		const { svg, legendHtml } = this._build_chart(data);

		const $hero = $(`
			<div style="background:var(--card-bg);border:1px solid var(--border-color);border-radius:10px;padding:24px;margin-bottom:20px;">
				<div style="display:grid;grid-template-columns:280px auto 220px;gap:24px;align-items:start;">

					<!-- LEFT: location + progress bar + legend -->
					<div>
						<h2 style="margin:0 0 2px;font-size:20px;font-weight:700;color:var(--text-color);">${data.location || __("All Locations")}</h2>
						<p style="margin:0 0 18px;color:var(--text-muted);font-size:13px;">${data.leed_version} &bull; ${data.year}</p>

						<div style="font-size:11px;color:var(--text-muted);margin-bottom:4px;">${__("Progress to certification")}</div>
						<div style="position:relative;background:var(--border-color);border-radius:6px;height:16px;overflow:hidden;">
							${[40,50,60,80].map(t =>
								`<div style="position:absolute;left:${((t/total)*100).toFixed(1)}%;top:0;bottom:0;width:2px;background:#fff;opacity:0.45;"></div>`
							).join("")}
							<div style="width:${pct}%;background:${lc.bar};height:100%;border-radius:6px;transition:width .6s;"></div>
						</div>
						<div style="display:flex;justify-content:space-between;font-size:10px;color:var(--text-muted);margin:3px 0 20px;">
							<span>0</span><span>C(40)</span><span>S(50)</span><span>G(60)</span><span>P(80)</span><span>110</span>
						</div>

						<!-- Legend -->
						<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 8px;">${legendHtml}</div>
					</div>

					<!-- CENTER: donut chart -->
					<div style="display:flex;justify-content:center;align-items:center;">${svg}</div>

					<!-- RIGHT: score badge + target -->
					<div style="text-align:center;padding-top:8px;">
						<div style="background:${lc.badge};color:#fff;border-radius:10px;padding:14px 28px;display:inline-block;margin-bottom:12px;">
							<div style="font-size:42px;font-weight:800;line-height:1;">${pts}</div>
							<div style="font-size:12px;opacity:0.85;">/ ${total} points</div>
						</div>
						<div style="font-weight:700;font-size:18px;color:${lc.badge};margin-bottom:20px;">${level}</div>
						<div style="font-size:12px;color:var(--text-muted);">Target: <strong style="color:var(--text-color);">${data.certification_target || "—"}</strong></div>

						<div style="margin-top:20px;display:flex;flex-direction:column;gap:6px;">
							${[{l:"Platinum",v:80},{l:"Gold",v:60},{l:"Silver",v:50},{l:"Certified",v:40}].map(t => {
								const reached = pts >= t.v;
								const c = levelColors[t.l];
								return `<div style="display:flex;align-items:center;gap:8px;font-size:12px;${reached?"":"opacity:.45"}">
									<span style="width:10px;height:10px;border-radius:50%;background:${c.bar};display:inline-block;"></span>
									<span style="color:var(--text-color);">${t.l}</span>
									<span style="color:var(--text-muted);margin-left:auto;">${t.v} pts</span>
									${reached ? `<span style="color:#27ae60;font-weight:700;">✔</span>` : ""}
								</div>`;
							}).join("")}
						</div>
					</div>
				</div>
			</div>
		`).appendTo(this.$container);
	}

	// ── SVG open-arc radial chart (LEED-style) ───────────────────────────────
	_build_chart(data) {
		// Gap centred on the LEFT (9-o'clock = 180° in SVG coords).
		// Arc sweeps from 225° (lower-left) clockwise 270° ending at 135° (upper-left).
		// That leaves a 90° opening on the left side — matches the reference image.
		const cx = 200, cy = 190;          // centre; shifted right+down to give room for labels
		const ringW = 14, gap = 3, baseR = 30;
		const START_DEG = 225;             // lower-left  (7:30 on a clock)
		const MAX_SWEEP = 270;             // 3/4 circle  → 90° gap on left

		const toRad = d => (d * Math.PI) / 180;
		const pt = (r, deg) => [cx + r * Math.cos(toRad(deg)), cy + r * Math.sin(toRad(deg))];
		const arcPath = (r, startDeg, sweepDeg) => {
			if (sweepDeg < 0.5) return "";
			const [sx, sy] = pt(r, startDeg);
			const [ex, ey] = pt(r, startDeg + sweepDeg);
			return `M${sx.toFixed(1)},${sy.toFixed(1)} A${r},${r},0,${sweepDeg > 180 ? 1 : 0},1,${ex.toFixed(1)},${ey.toFixed(1)}`;
		};

		let paths = "";
		let labelSvg = "";      // category labels + connectors inside the SVG left gap
		let legendHtml = "";

		CAT_META.forEach((cat, i) => {
			const catData   = data.categories[cat.code] || {};
			const achieved  = catData.points_achieved || 0;
			const r         = baseR + i * (ringW + gap);
			const fillSweep = Math.min(achieved / cat.max, 1) * MAX_SWEEP;

			// ── start point of this ring (lower-left of the gap) ────────────
			const [sx, sy] = pt(r, START_DEG);
			// ── end point of this ring (upper-left of the gap) ──────────────
			const [ex, ey] = pt(r, START_DEG + MAX_SWEEP); // = START+270 = 135°

			// Background track (flat ends so the gap looks clean)
			paths += `<path d="${arcPath(r, START_DEG, MAX_SWEEP)}"
				fill="none" stroke="${cat.color}" stroke-width="${ringW}" opacity="0.18" stroke-linecap="butt"/>`;

			// Achievement arc (round tip at the filled end)
			if (fillSweep > 1) {
				paths += `<path d="${arcPath(r, START_DEG, fillSweep)}"
					fill="none" stroke="${cat.color}" stroke-width="${ringW}" stroke-linecap="round"/>`;
			}

			// ── Label pinned to the upper-left end of the track (at 135°) ───
			// Short tick from arc end outward, then the category shortcode
			const lx = ex.toFixed(1), ly = ey.toFixed(1);
			const tickEndX = (cx + (r + ringW) * Math.cos(toRad(135))).toFixed(1);
			const tickEndY = (cy + (r + ringW) * Math.sin(toRad(135))).toFixed(1);
			labelSvg += `
				<text x="${(parseFloat(ex) - 14).toFixed(1)}" y="${(parseFloat(ey) - 6).toFixed(1)}"
					text-anchor="middle" font-size="8.5" font-weight="700" fill="${cat.color}">${cat.code}</text>`;

			// ── Achieved count at the arc's filled tip ───────────────────────
			if (fillSweep > 5) {
				const tipDeg = START_DEG + fillSweep;
				const [tx, ty] = pt(r, tipDeg);
				paths += `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="5" fill="${cat.color}"/>
					<text x="${tx.toFixed(1)}" y="${(ty + 3.5).toFixed(1)}" text-anchor="middle"
						font-size="7" font-weight="700" fill="#fff">${achieved}</text>`;
			}

			// HTML legend row (below chart)
			legendHtml += `
				<div style="display:flex;align-items:center;gap:5px;margin-bottom:4px;">
					<div style="width:9px;height:9px;border-radius:50%;background:${cat.color};flex-shrink:0;"></div>
					<span style="font-size:11px;color:var(--text-muted);flex:1;">${cat.label}</span>
					<span style="font-size:11px;font-weight:600;color:var(--text-color);">${achieved}/${cat.max}</span>
				</div>`;
		});

		// Total score in centre
		const totalPts = Math.round(
			Object.values(data.categories).reduce((s, c) => s + (c.points_achieved || 0), 0)
		);
		paths += `
			<text x="${cx}" y="${cy - 8}" text-anchor="middle" font-size="34" font-weight="800" fill="var(--heading-color)">${totalPts}</text>
			<text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="10" fill="var(--text-muted)" letter-spacing="1.5">TOTAL PTS</text>
		`;

		// viewBox: give 20px breathing room on all sides
		// With cx=200, cy=190, max r = 30+7*17 = 149  → chart spans roughly 51–349 x, 41–339 y
		const svgW = 380, svgH = 360;
		return {
			svg: `<svg viewBox="10 10 ${svgW} ${svgH}" style="width:${svgW}px;height:${svgH}px;">${paths}${labelSvg}</svg>`,
			legendHtml,
		};
	}

	// ── Per-category collapsible cards ────────────────────────────────────────
	_render_category_cards(data) {
		CAT_META.forEach(meta => {
			const cat = data.categories[meta.code];
			if (!cat) return;

			const $card = $(`
				<div style="background:var(--card-bg);border:1px solid var(--border-color);border-radius:8px;margin-bottom:14px;overflow:hidden;">
					<div class="cat-hdr" style="padding:13px 18px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;background:var(--subtle-fg);">
						<div style="display:flex;align-items:center;gap:10px;">
							<span style="background:${meta.color};color:#fff;border-radius:4px;padding:2px 9px;font-size:11px;font-weight:700;">${meta.code}</span>
							<span style="font-weight:600;font-size:14px;color:var(--text-color);">${cat.label}</span>
						</div>
						<div style="display:flex;align-items:center;gap:10px;">
							${this._badge(cat.points_achieved, cat.points_possible)}
							<span class="chev" style="color:var(--text-muted);">▾</span>
						</div>
					</div>
					<div class="cat-body" style="max-height:0;overflow:hidden;transition:max-height .3s;">
						<div style="padding:14px 18px 16px;">
							${this._metrics(cat)}
							${this._credits_table(cat.credits)}
						</div>
					</div>
				</div>
			`).appendTo(this.$container);

			$card.find(".cat-hdr").on("click", () => {
				const $b = $card.find(".cat-body"), open = $b.css("max-height") !== "0px";
				$b.css("max-height", open ? "0px" : "900px");
				$card.find(".chev").text(open ? "▾" : "▴");
			});
		});
	}

	_badge(achieved, possible) {
		const pct = possible > 0 ? achieved / possible : 0;
		const color = pct >= 0.8 ? "#27ae60" : pct >= 0.5 ? "#f39c12" : pct > 0 ? "#3498db" : "#e74c3c";
		return `<span style="background:${color};color:#fff;border-radius:20px;padding:2px 12px;font-weight:700;font-size:13px;">${achieved} / ${possible}</span>`;
	}

	_metrics(cat) {
		if (!cat.metrics || !Object.keys(cat.metrics).length) return "";
		const items = Object.entries(cat.metrics).map(([k, v]) => {
			const label = k.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase());
			const val   = typeof v === "number" ? (Number.isInteger(v) ? v.toLocaleString() : v.toFixed(2)) : v;
			return `<span style="margin-right:20px;font-size:12px;"><span style="color:var(--text-muted);">${label}:</span> <strong style="color:var(--text-color);">${val}</strong></span>`;
		}).join("");
		return `<div style="background:var(--control-bg);border-radius:6px;padding:10px 14px;margin-bottom:12px;">${items}</div>`;
	}

	_credits_table(credits) {
		if (!credits || !credits.length) return `<p class="text-muted" style="font-size:13px;margin:0;">No credit data recorded.</p>`;

		const icons = {
			achieved:     `<span style="color:#27ae60;font-weight:700;">✔</span>`,
			partial:      `<span style="color:#f39c12;font-weight:700;">◑</span>`,
			not_achieved: `<span style="color:#e74c3c;font-weight:700;">✗</span>`,
			manual:       `<span style="color:#3498db;font-weight:700;">?</span>`,
			prerequisite: `<span style="color:var(--text-muted);font-weight:700;">P</span>`,
		};

		const rows = credits.map(c => {
			const isPrereq = c.status === "prerequisite";
			return `<tr style="border-bottom:1px solid var(--border-color);">
				<td style="padding:7px 6px;width:24px;text-align:center;">${icons[c.status] || ""}</td>
				<td style="padding:7px 6px;font-size:13px;font-weight:${isPrereq ? 400 : 500};color:var(--text-color);">${c.name}</td>
				<td style="padding:7px 6px;font-size:12px;color:var(--text-muted);">${c.detail || ""}</td>
				<td style="padding:7px 6px;text-align:right;font-size:13px;font-weight:600;white-space:nowrap;color:var(--text-color);">
					${isPrereq ? `<span style="font-size:11px;color:var(--text-muted);">Required</span>` : `${c.points} / ${c.max_points}`}
				</td>
			</tr>`;
		}).join("");

		return `
			<table style="width:100%;border-collapse:collapse;">
				<thead>
					<tr style="border-bottom:2px solid var(--border-color);">
						<th style="padding:6px;width:24px;"></th>
						<th style="padding:6px;text-align:left;font-size:12px;color:var(--text-muted);">Credit</th>
						<th style="padding:6px;text-align:left;font-size:12px;color:var(--text-muted);">Detail</th>
						<th style="padding:6px;text-align:right;font-size:12px;color:var(--text-muted);">Points</th>
					</tr>
				</thead>
				<tbody>${rows}</tbody>
			</table>`;
	}
}
