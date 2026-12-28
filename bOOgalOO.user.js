// ==UserScript==
// @name          ✎p͓̽i͓̽c͓̽T͓̽w͓̽e͓̽a͓̽x͓̽ bOOgalOO
// @namespace     leafsoup
// @version       1.7.2-erwytweax
// @description   this version has THEMES
// @author        leafsoup & erwynne
// @match         *://*.picmix.com/*
// @grant         none
// @license GNU General Public License (GPL) v3
// @require      https://cdn.jsdelivr.net/npm/localforage@1.10.0/dist/localforage.min.js
// @run-at        document-idle
// @downloadURL   https://raw.githubusercontent.com/erwynne/picmix-boogaloo/main/bOOgalOO.user.js
// @updateURL     https://raw.githubusercontent.com/erwynne/picmix-boogaloo/main/bOOgalOO.user.js
// ==/UserScript==
/* global $, jQuery, fabric, localforage */
(function() {
	'use strict';
	const PFX_cookie = (name, value) => {
		const site = location.hostname.split('.').slice(-2).join('.');
		document.cookie = `${name}=${value}; domain=.${site}; path=/; max-age=31536000; SameSite=Lax`;
	};
	const PFX_imgSize = (im, url) => {
		let w = im.naturalWidth || 0, h = im.naturalHeight || 0;
		const m = /^data:image\/svg\+xml(;base64)?,([\s\S]*)$/i.exec(url || '');
		if (!m) return [w, h];
		let txt = m[2];
		try {
			txt = m[1] ? atob(txt) : decodeURIComponent(txt);
		} catch (e) {}
		const tag = (/<svg\b[^>]*>/i.exec(txt) || [''])[0];
		const num = (n) => {
			const a = new RegExp('\\s' + n + '\\s*=\\s*["\']\\s*([\\d.]+)\\s*([a-z%]*)', 'i').exec(tag);
			return a && a[2] !== '%' ? +a[1] : 0;
		};
		let sw = num('width'), sh = num('height');
		const vb = /\sviewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(tag);
		if (!(sw && sh) && vb) {
			sw = +vb[1];
			sh = +vb[2];
		}
		if (sw > 0 && sh > 0) {
			const k = Math.max(w, h, 64) / Math.max(sw, sh);
			w = sw * k;
			h = sh * k;
		}
		return [w, h];
	};
	const PFX_svgSized = (url) => {
		const m = /^data:image\/svg\+xml(;base64)?,([\s\S]*)$/i.exec(url || '');
		if (!m) return url;
		let txt = m[2];
		try {
			txt = m[1] ? atob(txt) : decodeURIComponent(txt);
		} catch (e) {
			return url;
		}
		const tag = (/<svg\b[^>]*>/i.exec(txt) || [''])[0];
		const has = (n) => new RegExp('\\s' + n + '\\s*=\\s*["\']\\s*[\\d.]+\\s*(?!%)[a-z]*\\s*["\']', 'i').test(tag);
		const vb = /\sviewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(tag);
		if (!tag || !vb || (has('width') && has('height')) || !(+vb[1] > 0 && +vb[2] > 0)) return url;
		const k = 256 / Math.max(+vb[1], +vb[2]);
		const fixed = tag.replace(/\s(width|height)\s*=\s*(["'])[^"']*\2/gi, '').replace(/^<svg\b/i, `<svg width="${+vb[1] * k}" height="${+vb[2] * k}"`);
		return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(txt.replace(tag, fixed));
	};
	const PFX_lum = (c) => {
		const lin = v => {
			v /= 255;
			return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
		};
		return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
	};
	const PFX_contrast = (x, y) => (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
	const PFX_ownOrigin = () => {
		const h = location.hostname;
		return /(^|\.)picmix\.com$/i.test(h) ? location.origin : 'https://www.picmix.com';
	};
	const PFX_stampHostRe = /^(?:https?:)?\/\/((?:[a-z0-9-]+\.)*picmix\.com)(?=\/output\/)/i;
	const PFX_needsHostFix = (u) => {
		if (typeof u !== 'string') return false;
		const m = u.match(PFX_stampHostRe);
		return !!m && m[1].toLowerCase() !== location.hostname.toLowerCase();
	};
	const PFX_fixStampUrl = (u) => (PFX_needsHostFix(u) ? u.replace(PFX_stampHostRe, PFX_ownOrigin()) : u);
	const PFX_fixRecord = (r) => {
		if (!r || typeof r !== 'object') return false;
		let changed = false;
		['srcThumb', 'srcNormal', 'src'].forEach(k => {
			if (typeof r[k] === 'string') {
				const f = PFX_fixStampUrl(r[k]);
				if (f !== r[k]) {
					r[k] = f;
					changed = true;
				}
			}
		});
		return changed;
	};
	const PFX_installImageUrlGuard = () => {
		if (window.__pfxImageGuard) return;
		window.__pfxImageGuard = true;
		const needsFix = PFX_needsHostFix;
		const patchSrc = (proto) => {
			const d = proto && Object.getOwnPropertyDescriptor(proto, 'src');
			if (!d || !d.set) return;
			Object.defineProperty(proto, 'src', {
				configurable: true,
				enumerable: d.enumerable,
				get: d.get,
				set(v) {
					d.set.call(this, needsFix(v) ? PFX_fixStampUrl(v) : v);
				}
			});
		};
		patchSrc(window.HTMLImageElement && HTMLImageElement.prototype);
		patchSrc(window.HTMLMediaElement && HTMLMediaElement.prototype);
		const origSetAttr = Element.prototype.setAttribute;
		Element.prototype.setAttribute = function(name, value) {
			if (String(name).toLowerCase() === 'src' && needsFix(value)) value = PFX_fixStampUrl(value);
			return origSetAttr.call(this, name, value);
		};
			// html bypasses both of the above (i dont use text much but i dont wanna brick it)
		const fixEl = (el) => {
			if (el.tagName && /^(IMG|VIDEO|SOURCE)$/.test(el.tagName)) {
				const v = el.getAttribute('src');
				if (needsFix(v)) origSetAttr.call(el, 'src', PFX_fixStampUrl(v));
			}
		};
		new MutationObserver(muts => {
			for (const m of muts) {
				if (m.type === 'attributes') fixEl(m.target);
				else m.addedNodes.forEach(n => {
					if (n.nodeType !== 1) return;
					fixEl(n);
					if (n.querySelectorAll) n.querySelectorAll('img, video, source').forEach(fixEl);
				});
			}
		}).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
	};
	const PFX_VERSION = '1.7.2 Build 198';
	const PicMixMakerExtension = {
		version: '0.7b',
		init() {
			PFX_installImageUrlGuard();
			console.log('pictweax ' + PFX_VERSION + ' loaded');
			if (document.body.dataset.layerPluginActive === 'true') {
				alert('NOTE: the standalone "𝜗𝜚⋆₊˚picmix layer manager + favorites" userscript is active!  the layer extension has been added to pictweax, so please disable that one and only use pictweax to prevent conflicts :D this userscript will not load otherwise.');
				return;
			}
			document.body.dataset.pictweaxPluginActive = 'true';
			this.features.favorites.watchEarly();
			const interval = setInterval(() => {
				if (typeof window.maker !== 'undefined' && $('#mk-context-actions-list').length && $('#pages-header').length) {
					clearInterval(interval);
					this.start();

				}
			}, 500);
		},

		async start() {
			await this.settings.init();
			await this.features.favorites.loadLocal();
			this.fabricSetup.init();
			this.ui.init();
			Object.values(this.features).forEach(feature => feature.init && feature.init());
			this.core.init();
			this.settings.applyAll();
			if (this.settings.get('loadAutosave')) {
				const autosaveData = await localforage.getItem(this.features.quickSave.autosaveSlotKey);
				if (autosaveData) {
					console.log('loading autosave on page load...');
					await this.features.quickSave.loadAutosave();
				}
			}
		},
		utils: {
			// bOOgalOO no longer exports images to remain in line and respectful of PicMix values
			downloadBlob(blob, filename) {
				const url = URL.createObjectURL(blob);
				const a = document.createElement('a');
				a.style.display = 'none';
				a.href = url;
				a.download = filename;
				document.body.appendChild(a);
				a.click();
				URL.revokeObjectURL(url);
				a.remove();
			},
			debounce(func, delay) {
				let timeoutId;
				return (...args) => {
					clearTimeout(timeoutId);
					timeoutId = setTimeout(() => func(...args), delay);
				};
			},
			history() {
				if (typeof window.maker.pushHistory === 'function') window.maker.pushHistory();
			},
			shiftLinks(text, dir) {
				const turn = (ch) => {
					const a = ch <= 'Z' ? 65 : 97;
					return String.fromCharCode((ch.charCodeAt(0) - a + dir + 26) % 26 + a);
				};
				const find = dir > 0 ? /(?:https?:)?\/\/[A-Za-z0-9.-]*picmix\.[A-Za-z0-9.-]+[^\s"'\\<>)]*/gi : /(?:iuuqt?:)?\/\/[A-Za-z0-9.-]*qjdnjy\.[A-Za-z0-9.-]+[^\s"'\\<>)]*/gi;
				return text.replace(find, (link) => link.replace(/[A-Za-z]/g, turn));
			},
			packExport(data) {
				return this.shiftLinks(JSON.stringify({ pfxLinks: 1, ...data }, null, 2), 1);
			},
			readExport(text) {
				const data = JSON.parse(text);
				if (data && data.pfxLinks === 1) {
					const out = JSON.parse(this.shiftLinks(text, -1));
					delete out.pfxLinks;
					return out;
				}
				return data;
			},
			saveText(text, name) {
				this.downloadBlob(new Blob([text], { type: 'application/json' }), name);
			},
			filterEach(edit, after) {
				const list = window.maker.canvas.getActiveObjects();
				if (!list.length) return;
				window.maker.setCanvasLoading(true);
				setTimeout(() => {
					try {
						list.forEach(obj => {
							const target = this.target(obj);
							if (!target || edit(target, obj) === false) return;
							if (window.maker.isTextObject(obj)) window.maker.setDirtyTextObject(obj);
							target.applyFilters();
						});
						window.maker.canvas.requestRenderAll();
						this.history();
						if (after) after();
					} finally {
						window.maker.setCanvasLoading(false);
					}
				}, 10);
			},
			SAVE_KEYS: ['globalCompositeOperation', 'filters', 'clipPath', 'isDrawingBackground', 'patternSource', 'isText', 'isTextRect', 'isTextStroke', 'isTextClip', 'textString', 'pfxText', 'stampId', 'shapeIndex', 'srcBeforeAnimation', '_pfxMask', '_pfxCutter', '_pfxOpacity', 'pfxBaked'],
			target(obj) {
				return obj && window.maker.isTextObject(obj) ? window.maker.getTextPatternObject(obj) : obj;
			},
			centerFix(o) {
				if (!o.group || (typeof o.left === 'number' && typeof o.top === 'number' && Number.isFinite(o.left + o.top))) return;
				const m = o.calcOwnMatrix(), drawn = m.every(v => typeof v === 'number' && Number.isFinite(v));
				if (!drawn) Object.assign(o, { scaleX: 1, scaleY: 1, angle: 0, skewX: 0, skewY: 0, flipX: false, flipY: false });
				o.setPositionByOrigin(new fabric.Point(drawn ? m[4] : 0, drawn ? m[5] : 0), 'center', 'center');
				o.dirty = true;
				o.group.dirty = true;
			}
		},
		fabricSetup: {
			init() {
				window.fabric.PfxFolder = fabric.util.createClass(fabric.Object, {
					type: 'pfxFolder',
					isFolder: true,
					initialize(options) {
						this.callSuper('initialize', options);
						this.set({ width: 1, height: 1, left: -50, top: -50, visible: false, selectable: false, evented: false, hasControls: false, hasBorders: false, excludeFromExport: true, objectCaching: false });
					},
					_render() {},
					toObject(propertiesToInclude) {
						return fabric.util.object.extend(this.callSuper('toObject', propertiesToInclude), { pfxFolderId: this.pfxFolderId, pfxName: this.pfxName, pfxOpen: this.pfxOpen });
					}
				});
				window.fabric.PfxFolder.fromObject = (object, callback) => fabric.Object._fromObject('PfxFolder', object, callback);
				this.setupOutlineFilter();
				this.setupStackBlurFilter();
				this.setupGradientOverlayFilter();
				this.setupImageFilters();
				this.setupCustomSerialization();
				fabric.enableGLFiltering = PicMixMakerExtension.settings.get('useWebGL');
			},
			setupImageFilters() {
				const F = fabric.Image.filters;
				[['PfxSaturation', 'Saturation'], ['PfxContrast', 'Contrast'], ['PfxBrightness', 'Brightness']].forEach(([type, base]) => {
					if (!F[base] || F[type]) return;
					F[type] = fabric.util.createClass(F[base], { type });
					F[type].fromObject = F.BaseFilter.fromObject;
				});
			},
			setupOutlineFilter() {
				fabric.Image.filters.OutlineFilter = fabric.util.createClass(fabric.Image.filters.BaseFilter, {
					type: 'OutlineFilter',
					color: '#000000',
					thickness: 0,
					mainParameter: 'thickness',
					fragmentSource: `precision highp float;varying vec2 vTexCoord;uniform sampler2D uTexture;uniform vec4 uColor;uniform float uThickness;uniform float uStepW;uniform float uStepH;void main(){vec4 originalColor=texture2D(uTexture,vTexCoord);vec4 outlineColor=vec4(0.0);if(uThickness>0.0){if(originalColor.a>0.1){outlineColor=vec4(uColor.rgb,1.0);}else{float totalAlpha=0.0;float maxDistance=uThickness;float maxDistanceSq=maxDistance*maxDistance;for(int iy=-10;iy<=10;iy++){for(int ix=-10;ix<=10;ix++){float oy=float(iy);float ox=float(ix);float distanceSq=ox*ox+oy*oy;if(distanceSq<=maxDistanceSq){vec2 neighborCoord=vTexCoord+vec2(ox*uStepW,oy*uStepH);vec4 neighborColor=texture2D(uTexture,neighborCoord);if(neighborColor.a>0.1){float distance=sqrt(distanceSq);totalAlpha+=(maxDistance-distance)/maxDistance;}}}}if(totalAlpha>0.0){outlineColor=vec4(uColor.r,uColor.g,uColor.b,uColor.a*min(1.0,totalAlpha));}}}float finalAlpha=originalColor.a+outlineColor.a*(1.0-originalColor.a);if(finalAlpha>0.0){gl_FragColor=vec4((originalColor.rgb*originalColor.a+outlineColor.rgb*outlineColor.a*(1.0-originalColor.a))/finalAlpha,finalAlpha);}else{gl_FragColor=vec4(0.0,0.0,0.0,0.0);}}`,
					getUniformLocations: function(gl, program) {
						return {
							uColor: gl.getUniformLocation(program, 'uColor'),
							uThickness: gl.getUniformLocation(program, 'uThickness'),
							uStepW: gl.getUniformLocation(program, 'uStepW'),
							uStepH: gl.getUniformLocation(program, 'uStepH'),
						};
					},
					sendUniformData: function(gl, uniformLocations) {
						const color = new fabric.Color(this.color).getSource();
						gl.uniform4fv(uniformLocations.uColor, [color[0] / 255, color[1] / 255, color[2] / 255, color[3]]);
						gl.uniform1f(uniformLocations.uThickness, this.thickness);
					},
					toObject: function() {
						return {
							type: this.type,
							color: this.color,
							thickness: this.thickness
						};
					},
					// full neighbor check
					applyTo2d: function(options) {
						const t = this.thickness;
						if (!t) return;
						const { data, width, height } = options.imageData;
						const oc = [parseInt(this.color.substring(1, 3), 16), parseInt(this.color.substring(3, 5), 16), parseInt(this.color.substring(5, 7), 16)];
						const W = width + 1, solid = new Uint8Array(width * height), sum = new Int32Array(W * (height + 1));
						for (let y = 0; y < height; y++) {
							let row = 0;
							for (let x = 0; x < width; x++) {
								const s = data[(y * width + x) * 4 + 3] > 25 ? 1 : 0;
								solid[y * width + x] = s;
								row += s;
								sum[(y + 1) * W + x + 1] = sum[y * W + x + 1] + row;
							}
						}
						const core = new Uint8Array(width * height), box = (x0, y0, x1, y1) => sum[(y1 + 1) * W + x1 + 1] - sum[y0 * W + x1 + 1] - sum[(y1 + 1) * W + x0] + sum[y0 * W + x0];
						for (let y = 0; y < height; y++) {
							for (let x = 0; x < width; x++) {
								const i = y * width + x;
								core[i] = solid[i] && box(Math.max(0, x - 1), Math.max(0, y - 1), Math.min(width - 1, x + 1), Math.min(height - 1, y + 1)) >= 3 ? 1 : 0;
							}
						}
						for (let y = 0; y < height; y++) {
							let row = 0;
							for (let x = 0; x < width; x++) {
								row += core[y * width + x];
								sum[(y + 1) * W + x + 1] = sum[y * W + x + 1] + row;
							}
						}
						const offs = [];
						for (let oy = -t; oy <= t; oy++) {
							for (let ox = -t; ox <= t; ox++) {
								const d2 = ox * ox + oy * oy;
								if (d2 <= t * t) offs.push(ox, oy, (t - Math.sqrt(d2)) / t);
							}
						}
						const ca = new Uint8ClampedArray(width * height);
						for (let y = 0; y < height; y++) {
							const y0 = Math.max(0, y - t), y1 = Math.min(height - 1, y + t);
							for (let x = 0; x < width; x++) {
								const i = y * width + x;
								if (core[i]) {
									ca[i] = 255;
									continue;
								}
								const x0 = Math.max(0, x - t), x1 = Math.min(width - 1, x + t);
								if (sum[(y1 + 1) * W + x1 + 1] - sum[y0 * W + x1 + 1] - sum[(y1 + 1) * W + x0] + sum[y0 * W + x0] === 0) continue;
								let total = 0;
								for (let k = 0; k < offs.length; k += 3) {
									const nx = x + offs[k], ny = y + offs[k + 1];
									if (nx >= 0 && nx < width && ny >= 0 && ny < height && core[ny * width + nx] && (total += offs[k + 2]) >= 1) break;
								}
								if (total > 0) ca[i] = Math.min(1.0, total) * 255;
							}
						}
						for (let i = 0, p = 0; i < ca.length; i++, p += 4) {
							if (!ca[i]) continue;
							const a = data[p + 3] / 255, c = ca[i] / 255, f = a + c * (1 - a), k = c * (1 - a);
							data[p] = (data[p] * a + oc[0] * k) / f;
							data[p + 1] = (data[p + 1] * a + oc[1] * k) / f;
							data[p + 2] = (data[p + 2] * a + oc[2] * k) / f;
							data[p + 3] = f * 255;
						}
					}
				});
				fabric.Image.filters.OutlineFilter.fromObject = function(object, callback) {
					var filter = new fabric.Image.filters.OutlineFilter(object);
					callback && callback(filter);
					return filter;
				};
			},
			setupStackBlurFilter() {
				const mulTable = [512, 512, 456, 512, 328, 456, 335, 512, 405, 328, 271, 456, 388, 335, 292, 512, 454, 405, 364, 328, 298, 271, 496, 456, 420, 388, 360, 335, 312, 292, 273, 512, 482, 454, 428, 405, 383, 364, 345, 328, 312, 298, 284, 271, 259, 496, 475, 456, 437, 420, 404, 388, 374, 360, 347, 335, 323, 312, 302, 292, 282, 273, 265, 512, 497, 482, 468, 454, 441, 428, 417, 405, 394, 383, 373, 364, 354, 345, 337, 328, 320, 312, 305, 298, 291, 284, 278, 271, 265, 259, 507, 496, 485, 475, 465, 456, 446, 437, 428, 420, 412, 404, 396, 388, 381, 374, 367, 360, 354, 347, 341, 335, 329, 323, 318, 312, 307, 302, 297, 292, 287, 282, 278, 273, 269, 265, 261, 512, 505, 497, 489, 482, 475, 468, 461, 454, 447, 441, 435, 428, 422, 417, 411, 405, 399, 394, 389, 383, 378, 373, 368, 364, 359, 354, 350, 345, 341, 337, 332, 328, 324, 320, 316, 312, 309, 305, 301, 298, 294, 291, 287, 284, 281, 278, 274, 271, 268, 265, 262, 259, 257, 507, 501, 496, 491, 485, 480, 475, 470, 465, 460, 456, 451, 446, 442, 437, 433, 428, 424, 420, 416, 412, 408, 404, 400, 396, 392, 388, 385, 381, 377, 374, 370, 367, 363, 360, 357, 354, 350, 347, 344, 341, 338, 335, 332, 329, 326, 323, 320, 318, 315, 312, 310, 307, 304, 302, 299, 297, 294, 292, 289, 287, 285, 282, 280, 278, 275, 273, 271, 269, 267, 265, 263, 261, 259];
				const shgTable = [9, 11, 12, 13, 13, 14, 14, 15, 15, 15, 15, 16, 16, 16, 16, 17, 17, 17, 17, 17, 17, 17, 18, 18, 18, 18, 18, 18, 18, 18, 18, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 23, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24, 24];
				class BlurStack {
					constructor() {
						this.r = 0;
						this.g = 0;
						this.b = 0;
						this.a = 0;
						this.next = null;
					}
				}

				function processImageDataRGBA(imageData, topX, topY, width, height, radius) {
					const pixels = imageData.data;
					const div = 2 * radius + 1;
					const widthMinus1 = width - 1;
					const heightMinus1 = height - 1;
					const radiusPlus1 = radius + 1;
					const sumFactor = radiusPlus1 * (radiusPlus1 + 1) / 2;
					const stackStart = new BlurStack();
					let stack = stackStart;
					let stackEnd;
					for (let i = 1; i < div; i++) {
						stack = stack.next = new BlurStack();
						if (i === radiusPlus1) {
							stackEnd = stack;
						}
					}
					stack.next = stackStart;
					let stackIn = null,
						stackOut = null,
						yw = 0,
						yi = 0;
					const mulSum = mulTable[radius];
					const shgSum = shgTable[radius];
					for (let y = 0; y < height; y++) {
						stack = stackStart;
						const pr = pixels[yi],
							pg = pixels[yi + 1],
							pb = pixels[yi + 2],
							pa = pixels[yi + 3];
						for (let i = 0; i < radiusPlus1; i++) {
							stack.r = pr;
							stack.g = pg;
							stack.b = pb;
							stack.a = pa;
							stack = stack.next;
						}
						let rInSum = 0,
							gInSum = 0,
							bInSum = 0,
							aInSum = 0,
							rOutSum = radiusPlus1 * pr,
							gOutSum = radiusPlus1 * pg,
							bOutSum = radiusPlus1 * pb,
							aOutSum = radiusPlus1 * pa,
							rSum = sumFactor * pr,
							gSum = sumFactor * pg,
							bSum = sumFactor * pb,
							aSum = sumFactor * pa;
						for (let i = 1; i < radiusPlus1; i++) {
							const p = yi + ((widthMinus1 < i ? widthMinus1 : i) << 2);
							const r = pixels[p],
								g = pixels[p + 1],
								b = pixels[p + 2],
								a = pixels[p + 3];
							const rbs = radiusPlus1 - i;
							rSum += (stack.r = r) * rbs;
							gSum += (stack.g = g) * rbs;
							bSum += (stack.b = b) * rbs;
							aSum += (stack.a = a) * rbs;
							rInSum += r;
							gInSum += g;
							bInSum += b;
							aInSum += a;
							stack = stack.next;
						}
						stackIn = stackStart;
						stackOut = stackEnd;
						for (let x = 0; x < width; x++) {
							const paInitial = (aSum * mulSum) >>> shgSum;
							pixels[yi + 3] = paInitial;
							if (paInitial !== 0) {
								const a = 255 / paInitial;
								pixels[yi] = ((rSum * mulSum) >>> shgSum) * a;
								pixels[yi + 1] = ((gSum * mulSum) >>> shgSum) * a;
								pixels[yi + 2] = ((bSum * mulSum) >>> shgSum) * a;
							} else {
								pixels[yi] = pixels[yi + 1] = pixels[yi + 2] = 0;
							}
							rSum -= rOutSum;
							gSum -= gOutSum;
							bSum -= bOutSum;
							aSum -= aOutSum;
							rOutSum -= stackIn.r;
							gOutSum -= stackIn.g;
							bOutSum -= stackIn.b;
							aOutSum -= stackIn.a;
							let p = x + radius + 1;
							p = (yw + (p < widthMinus1 ? p : widthMinus1)) << 2;
							rInSum += (stackIn.r = pixels[p]);
							gInSum += (stackIn.g = pixels[p + 1]);
							bInSum += (stackIn.b = pixels[p + 2]);
							aInSum += (stackIn.a = pixels[p + 3]);
							rSum += rInSum;
							gSum += gInSum;
							bSum += bInSum;
							aSum += aInSum;
							stackIn = stackIn.next;
							const {
								r,
								g,
								b,
								a
							} = stackOut;
							rOutSum += r;
							gOutSum += g;
							bOutSum += b;
							aOutSum += a;
							rInSum -= r;
							gInSum -= g;
							bInSum -= b;
							aInSum -= a;
							stackOut = stackOut.next;
							yi += 4;
						}
						yw += width;
					}
					for (let x = 0; x < width; x++) {
						yi = x << 2;
						let pr = pixels[yi],
							pg = pixels[yi + 1],
							pb = pixels[yi + 2],
							pa = pixels[yi + 3],
							rOutSum = radiusPlus1 * pr,
							gOutSum = radiusPlus1 * pg,
							bOutSum = radiusPlus1 * pb,
							aOutSum = radiusPlus1 * pa,
							rSum = sumFactor * pr,
							gSum = sumFactor * pg,
							bSum = sumFactor * pb,
							aSum = sumFactor * pa;
						stack = stackStart;
						for (let i = 0; i < radiusPlus1; i++) {
							stack.r = pr;
							stack.g = pg;
							stack.b = pb;
							stack.a = pa;
							stack = stack.next;
						}
						let yp = width;
						let gInSum = 0,
							bInSum = 0,
							aInSum = 0,
							rInSum = 0;
						for (let i = 1; i <= radius; i++) {
							yi = (yp + x) << 2;
							const rbs = radiusPlus1 - i;
							rSum += (stack.r = (pr = pixels[yi])) * rbs;
							gSum += (stack.g = (pg = pixels[yi + 1])) * rbs;
							bSum += (stack.b = (pb = pixels[yi + 2])) * rbs;
							aSum += (stack.a = (pa = pixels[yi + 3])) * rbs;
							rInSum += pr;
							gInSum += pg;
							bInSum += pb;
							aInSum += pa;
							stack = stack.next;
							if (i < heightMinus1) {
								yp += width;
							}
						}
						yi = x;
						stackIn = stackStart;
						stackOut = stackEnd;
						for (let y = 0; y < height; y++) {
							let p = yi << 2;
							pixels[p + 3] = pa = (aSum * mulSum) >>> shgSum;
							if (pa > 0) {
								pa = 255 / pa;
								pixels[p] = ((rSum * mulSum) >>> shgSum) * pa;
								pixels[p + 1] = ((gSum * mulSum) >>> shgSum) * pa;
								pixels[p + 2] = ((bSum * mulSum) >>> shgSum) * pa;
							} else {
								pixels[p] = pixels[p + 1] = pixels[p + 2] = 0;
							}
							rSum -= rOutSum;
							gSum -= gOutSum;
							bSum -= bOutSum;
							aSum -= aOutSum;
							rOutSum -= stackIn.r;
							gOutSum -= stackIn.g;
							bOutSum -= stackIn.b;
							aOutSum -= stackIn.a;
							p = (x + (((p = y + radiusPlus1) < heightMinus1 ? p : heightMinus1) * width)) << 2;
							rSum += (rInSum += (stackIn.r = pixels[p]));
							gSum += (gInSum += (stackIn.g = pixels[p + 1]));
							bSum += (bInSum += (stackIn.b = pixels[p + 2]));
							aSum += (aInSum += (stackIn.a = pixels[p + 3]));
							stackIn = stackIn.next;
							rOutSum += (pr = stackOut.r);
							gOutSum += (pg = stackOut.g);
							bOutSum += (pb = stackOut.b);
							aOutSum += (pa = stackOut.a);
							rInSum -= pr;
							gInSum -= pg;
							bInSum -= pb;
							aInSum -= pa;
							stackOut = stackOut.next;
							yi += width;
						}
					}
					return imageData;
				}
				fabric.Image.filters.StackBlurFilter = fabric.util.createClass(fabric.Image.filters.BaseFilter, {
					type: 'StackBlurFilter',
					radius: 0,
					mainParameter: 'radius',
					applyTo2d: function(options) {
						if (this.radius === 0) {
							return;
						}
						processImageDataRGBA(options.imageData, 0, 0, options.imageData.width, options.imageData.height, this.radius);
					},
					getFragmentSource: function() {
						return this.fragmentSource;
					},
					toObject: function() {
						return {
							type: this.type,
							radius: this.radius
						};
					},
				});
				fabric.Image.filters.StackBlurFilter.fromObject = function(object, callback) {
					var filter = new fabric.Image.filters.StackBlurFilter(object);
					callback && callback(filter);
					return filter;
				};
			},
			// gradient blended over the pic
			// tilesX / tilesY
			setupGradientOverlayFilter() {
				const RAINBOW = ['#ff0000', '#ff8000', '#ffff00', '#00c000', '#0080ff', '#4b00ff', '#a000ff'];
				const rotateHue = (rgb, deg) => {
					if (!deg) return rgb;
					const [r, g, b] = rgb, max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
					if (max === min) return rgb; // greys have no hue
					const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
					let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
					h = (h / 6 + deg / 360) % 1;
					const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
					const hue2 = (t) => {
						t = (t + 1) % 1;
						return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
					};
					return [hue2(h + 1 / 3), hue2(h), hue2(h - 1 / 3)];
				};
				const hexToRgb = (h) => {
					const c = new fabric.Color(h).getSource();
					return [c[0] / 255, c[1] / 255, c[2] / 255];
				};
				fabric.Image.filters.GradientOverlayFilter = fabric.util.createClass(fabric.Image.filters.BaseFilter, {
					type: 'GradientOverlayFilter',
					preset: 'rainbow', // rainbow/duo-gradient
					tint: 210, // build 23
					hueShift: 0, // "Tint" slider
					scale: 1, // "Size" slider
					colors: RAINBOW,
					angle: 0,
					opacity: 0.5,
					tilesX: 1,
					tilesY: 1,
					mainParameter: 'opacity',
					fragmentSource: 'precision highp float;\n' +
						'uniform sampler2D uTexture;\n' +
						'uniform vec3 uColors[8];\n' +
						'uniform float uCount;\n' +
						'uniform float uOpacity;\n' +
						'uniform vec2 uDir;\n' +
						'uniform float uSpan;\n' +
						'uniform vec2 uTiles;\n' +
						'uniform float uScale;\n' +
						'varying vec2 vTexCoord;\n' +
						'vec3 gradientAt(float t) {\n' +
						'  float p = clamp(t, 0.0, 1.0) * (uCount - 1.0);\n' +
						'  vec3 c = uColors[0];\n' +
						'  for (int i = 0; i < 7; i++) {\n' +
						'    if (float(i) + 1.0 >= uCount) break;\n' +
						'    c = mix(c, uColors[i + 1], clamp(p - float(i), 0.0, 1.0));\n' +
						'  }\n' +
						'  return c;\n' +
						'}\n' +
						'void main() {\n' +
						'  vec4 color = texture2D(uTexture, vTexCoord);\n' +
						'  if (color.a <= 0.0) { gl_FragColor = color; return; }\n' +
						'  vec2 uv = fract(vTexCoord * uTiles);\n' +
						'  float t = dot(uv - 0.5, uDir) / (uSpan * uScale) + 0.5;\n' +
						'  t = abs(mod(t + 1.0, 2.0) - 1.0);\n' +
						'  vec3 g = gradientAt(t);\n' +
						'  vec3 b = color.rgb;\n' +
						'  vec3 lo = 2.0 * b * g;\n' +
						'  vec3 hi = 1.0 - 2.0 * (1.0 - b) * (1.0 - g);\n' +
						'  vec3 o = mix(lo, hi, step(0.5, b));\n' +
						'  gl_FragColor = vec4(mix(b, o, uOpacity), color.a);\n' +
						'}',
					_geometry() {
						const a = (this.angle || 0) * Math.PI / 180;
						const dx = Math.cos(a), dy = Math.sin(a);
						return { dx, dy, span: Math.abs(dx) + Math.abs(dy) || 1 };
					},
					_scale() {
						const v = Number(this.scale);
						return v > 0.01 ? v : 1;
					},
					_stops() {
						const list = (Array.isArray(this.colors) && this.colors.length ? this.colors : RAINBOW).slice(0, 8);
						if (list.length === 1) list.push(list[0]);
						const shift = ((Number(this.hueShift) || 0) % 360 + 360) % 360;
						return list.map(c => rotateHue(hexToRgb(c), shift));
					},
					getUniformLocations(gl, program) {
						return {
							uColors: gl.getUniformLocation(program, 'uColors'),
							uCount: gl.getUniformLocation(program, 'uCount'),
							uOpacity: gl.getUniformLocation(program, 'uOpacity'),
							uDir: gl.getUniformLocation(program, 'uDir'),
							uSpan: gl.getUniformLocation(program, 'uSpan'),
							uTiles: gl.getUniformLocation(program, 'uTiles'),
							uScale: gl.getUniformLocation(program, 'uScale')
						};
					},
					sendUniformData(gl, loc) {
						const stops = this._stops();
						const flat = new Float32Array(24);
						stops.forEach((c, i) => flat.set(c, i * 3));
						const { dx, dy, span } = this._geometry();
						gl.uniform3fv(loc.uColors, flat);
						gl.uniform1f(loc.uCount, stops.length);
						gl.uniform1f(loc.uOpacity, this.opacity);
						gl.uniform2fv(loc.uDir, [dx, dy]);
						gl.uniform1f(loc.uSpan, span);
						gl.uniform2fv(loc.uTiles, [this.tilesX || 1, this.tilesY || 1]);
						gl.uniform1f(loc.uScale, this._scale());
					},
					// BIG animated sheets can hold millions of pixels
					applyTo2d(options) {
						const { data, width, height } = options.imageData;
						const stops = this._stops();
						const n = stops.length;
						const { dx, dy, span } = this._geometry();
						const tx = this.tilesX || 1, ty = this.tilesY || 1;
						const sc = this._scale();
						const op = this.opacity;
						const frac = v => v - Math.floor(v);
						const STEPS = 4096;
						const grad = new Uint8Array(STEPS * 3);
						for (let s = 0; s < STEPS; s++) {
							const p = s / (STEPS - 1) * (n - 1);
							const k = Math.min(n - 2, Math.floor(p));
							const f = p - k;
							for (let ch = 0; ch < 3; ch++) grad[s * 3 + ch] = Math.round((stops[k][ch] + (stops[k + 1][ch] - stops[k][ch]) * f) * 255);
						}
						const mix = new Uint8Array(256 * 256);
						for (let gi = 0; gi < 256; gi++) {
							const g = gi / 255;
							for (let bi = 0; bi < 256; bi++) {
								const b = bi / 255;
								const o = b < 0.5 ? 2 * b * g : 1 - 2 * (1 - b) * (1 - g);
								mix[(gi << 8) | bi] = Math.round((b + (o - b) * op) * 255);
							}
						}
						const k0 = 1 / (span * sc);
						const colT = new Float32Array(width), rowT = new Float32Array(height);
						for (let x = 0; x < width; x++) colT[x] = (frac((x + 0.5) / width * tx) - 0.5) * dx * k0;
						for (let y = 0; y < height; y++) rowT[y] = (frac((y + 0.5) / height * ty) - 0.5) * dy * k0 + 0.5;
						let i = 0;
						for (let y = 0; y < height; y++) {
							const rt = rowT[y];
							for (let x = 0; x < width; x++, i += 4) {
								if (data[i + 3] === 0) continue;
								const u = colT[x] + rt + 1;
								const t = Math.abs(u - 2 * Math.floor(u * 0.5) - 1); // mirror 'w'
								const s = ((t > 1 ? 1 : t) * (STEPS - 1) + 0.5) | 0;
								const gi = s * 3;
								data[i] = mix[(grad[gi] << 8) | data[i]];
								data[i + 1] = mix[(grad[gi + 1] << 8) | data[i + 1]];
								data[i + 2] = mix[(grad[gi + 2] << 8) | data[i + 2]];
							}
						}
					},
					isNeutralState() {
						return !this.opacity;
					},
					toObject() {
						return {
							type: this.type,
							preset: this.preset,
							tint: this.tint,
							hueShift: this.hueShift,
							scale: this.scale,
							colors: (this.colors || RAINBOW).slice(),
							angle: this.angle,
							opacity: this.opacity,
							tilesX: this.tilesX,
							tilesY: this.tilesY
						};
					}
				});
				fabric.Image.filters.GradientOverlayFilter.fromObject = function(object, callback) {
					const filter = new fabric.Image.filters.GradientOverlayFilter(object);
					callback && callback(filter);
					return filter;
				};
				fabric.Image.filters.GradientOverlayFilter.RAINBOW = RAINBOW;
			},
			setupCustomSerialization() {
				const revive = (Klass) => function(object, callback) {
					fabric.util.loadImage(object.src, function(img, isError) {
						if (isError) {
							return callback && callback(null, true);
						}
						fabric.util.enlivenObjects([object.clipPath], function(enlivened) {
							object.clipPath = enlivened[0];
							fabric.Image.prototype._initFilters.call(object, object.filters, function(filters) {
								object.filters = filters || [];
								const instance = new Klass(img, object);
								callback && callback(instance);
							});
						});
					}, null, object.crossOrigin);
				};
				if (window.fabric && window.fabric.Image) {
					window.fabric.Image.fromObject = revive(fabric.Image);
				}
				if (window.fabric && window.fabric.Sprite) {
					const reviveSprite = revive(fabric.Sprite);
					window.fabric.Sprite.fromObject = function(object, callback) {
						['frameTimes', 'pfxBaseTimes'].forEach(k => {
							const packed = typeof object[k] === 'string' && /^(\d+)x(\d+(?:\.\d+)?)$/.exec(object[k]);
							if (packed) object[k] = Array(+packed[1]).fill(+packed[2]);
						});
						return reviveSprite(object, callback);
					};
					// important filter fix
					window.fabric.Sprite.prototype.applyFilters = function() {
						const out = fabric.Image.prototype.applyFilters.apply(this, arguments);
						if (this.tmpCanvas && this.spriteImages && typeof this.createSpriteImages === 'function') {
							this.createSpriteImages();
							this.lastFilters = JSON.stringify(this.filters);
						}
						return out;
					};
					// so i found out i can make all of those pics you upload that get a fucked up speed display properly
					const frameWait = (sprite) => {
						const t = (sprite.get('frameTimes') || [])[sprite.spriteIndex];
						return 10 * (t > 1 ? t : 10);
					};
					window.fabric.Sprite.prototype.play = function() {
						const me = this;
						clearTimeout(this.animTimeout);
						if (this.pfxFrozen) return (this.animTimeout = null);
						this.animTimeout = setTimeout(() => me.nextFrame(), frameWait(this));
					};
					window.fabric.Sprite.prototype.nextFrame = function() {
						if (this.pfxFrozen) return (this.animTimeout = null);
						if (this.onPlay) this.onPlay();
						this.dirty = true;
						this.spriteIndex++;
						if (this.spriteIndex >= (this.spriteImages || []).length) this.spriteIndex = 0;
						const me = this;
						this.animTimeout = setTimeout(() => me.nextFrame(), frameWait(this));
					};
					const packTimes = (t) => Array.isArray(t) && t.length > 1 && t.every(x => x === t[0]) ? t.length + 'x' + t[0] : t;
					const originalSpriteToObject = window.fabric.Sprite.prototype.toObject;
					window.fabric.Sprite.prototype.toObject = function(propertiesToInclude) {
						return fabric.util.object.extend(originalSpriteToObject.call(this, propertiesToInclude), {
							spriteWidth: this.spriteWidth,
							spriteHeight: this.spriteHeight,
							frameTimes: fabric.Sprite.pfxPack ? packTimes(this.frameTimes) : this.frameTimes,
							stampId: this.stampId,
							pfxPad: this.pfxPad,
							pfxSrc: this.pfxSrc,
							pfxSpeed: this.pfxSpeed,
							pfxFrozen: this.pfxFrozen || undefined,
							pfxBaseTimes: fabric.Sprite.pfxPack ? packTimes(this.pfxBaseTimes) : this.pfxBaseTimes,
							pfxMotion: this.pfxMotion
						});
					};
				}
				if (window.fabric && window.fabric.Rect) {
					const originalRectToObject = window.fabric.Rect.prototype.toObject;
					const DRAW_FLAGS = ['selectable', 'evented', 'hasControls', 'hasBorders', 'objectCaching', 'lockMovementX', 'lockMovementY', 'lockRotation', 'lockScalingX', 'lockScalingY', 'hoverCursor', 'excludeFromExport', 'perPixelTargetFind'];
					window.fabric.Rect.prototype.toObject = function(propertiesToInclude) {
						const object = originalRectToObject.call(this, propertiesToInclude);
						if (this.isDrawingBackground) {
							object.patternSource = this.patternSource.toObject(propertiesToInclude);
							object.pfxFlags = {};
							DRAW_FLAGS.forEach(k => object.pfxFlags[k] = this[k]);
							const el = this.clipPath && this.clipPath.getElement && this.clipPath.getElement();
							if (el) {
								if (typeof el.toDataURL === 'function') object.clipPathCanvasUrl = el.toDataURL();
								else {
									const c = fabric.util.createCanvasElement();
									c.width = el.naturalWidth || el.width;
									c.height = el.naturalHeight || el.height;
									c.getContext('2d').drawImage(el, 0, 0);
									object.clipPathCanvasUrl = c.toDataURL();
								}
							}
						}
						return object;
					};
					const toLive = fabric.Pattern.prototype.toLive;
					fabric.Pattern.prototype.toLive = function() {
						try {
							return toLive.apply(this, arguments);
						} catch (err) {
							return 'rgba(0,0,0,0)';
						}
					};
					const originalRectFromObject = window.fabric.Rect.fromObject;
					const patternFrom = (src, extra) => {
						const patternStaticCanvas = new fabric.StaticCanvas();
						patternStaticCanvas.add(src);
						return new fabric.Pattern(Object.assign({ repeat: 'repeat' }, extra, {
							source: function() {
								patternStaticCanvas.setDimensions({
									width: src.getScaledWidth(),
									height: src.getScaledHeight()
								});
								patternStaticCanvas.renderAll();
								return patternStaticCanvas.getElement();
							}
						}));
					};
					const fillExtra = (fill) => {
						const extra = Object.assign({}, fill && typeof fill === 'object' ? fill : {});
						delete extra.type;
						delete extra.source;
						return extra;
					};
					const deadSource = (fill) => !!fill && typeof fill === 'object' && typeof fill.source === 'string' && !/^(data|blob|https?|file):|^\//.test(fill.source);
					window.fabric.Rect.fromObject = function(object, callback) {
						if (!object.isDrawingBackground) {
							if (!deadSource(object.fill)) return originalRectFromObject.call(this, object, callback);
							const fill = object.fill, options = fabric.util.object.clone(object);
							options.fill = 'rgb(0,0,0)';
							delete options.patternSource;
							const finish = (src) => originalRectFromObject.call(this, options, (rect) => {
								if (rect && src) {
									rect.patternSource = src;
									rect.set('fill', patternFrom(src, fillExtra(fill)));
									if (src.type === 'sprite') {
										src.onPlay = src.onPlay || (() => {
											const main = window.maker && window.maker.canvas;
											if (!main || !main.contextContainer || !main.getObjects().includes(rect.group || rect)) return;
											rect.dirty = true;
											if (rect.group) rect.group.dirty = true;
											main.requestRenderAll();
										});
										if (!src.animTimeout && !src.pfxFrozen && typeof src.play === 'function') src.play();
									}
								}
								callback && callback(rect);
							});
							return object.patternSource && typeof object.patternSource === 'object' ? fabric.util.enlivenObjects([object.patternSource], ([src]) => finish(src)) : finish(null);
						}
						const {
							clipPathCanvasUrl,
							patternSource: patternSourceData
						} = object;
						fabric.util.enlivenObjects([patternSourceData], function([revivedPatternSource]) {
							fabric.util.loadImage(clipPathCanvasUrl, function(clipPathImageEl) {
								const pattern = patternFrom(revivedPatternSource, fillExtra(object.fill));
								let mask = clipPathImageEl;
								if (mask) {
									mask = fabric.util.createCanvasElement();
									mask.width = clipPathImageEl.naturalWidth || clipPathImageEl.width;
									mask.height = clipPathImageEl.naturalHeight || clipPathImageEl.height;
									mask.getContext('2d').drawImage(clipPathImageEl, 0, 0);
								}
								const clipPathImage = new fabric.Image(mask, { left: 'center', top: 'center' });
								const options = fabric.util.object.clone(object);
								Object.assign(options, { selectable: false, evented: false }, object.pfxFlags || {});
								delete options.pfxFlags;
								delete options.patternSource;
								delete options.clipPathCanvasUrl;
								delete options.clipPath;
								delete options.fill;
								options.fill = pattern;
								options.clipPath = clipPathImage;
								options.patternSource = revivedPatternSource;
								const rectInstance = new fabric.Rect(options);
								callback(rectInstance);
							});
						});
					};
				}
			}
		},
		ui: {
			init() {
				this.injectCSS();
				this.buildElements();
				this.bindEvents();
			},
			buildElements() {
				const flipBoxInner = $('.flip-box-inner');
				const flipBoxBack = $('.flip-box-back');
				this.$flipBoxExtension = $('<div class="flip-box-extension"></div>').appendTo(flipBoxInner);
				this.$flipBoxFilters = $('<div class="flip-box-filters"></div>').appendTo(flipBoxInner);
				this.$extensionActionsList = $('<ul id="mk-extension-actions-list"></ul>').appendTo(this.$flipBoxExtension);
				this.$filtersActionsList = $('<ul id="mk-filters-actions-list"></ul>').appendTo(this.$flipBoxFilters);
				this.$outlinePanelButton = this.createButton('mk-outline-panel-button', 'Set object outline', 'Outline').appendTo(this.$extensionActionsList);
				this.$skewerButton = this.createButton('mk-skewer-button', 'Toggle free scaling', 'Free Scale').appendTo(this.$extensionActionsList);
				this.$alphaClipButton = this.createButton('mk-alpha-clip-button', 'Toggle Alpha Clip on selected layer', 'Clip').appendTo(this.$extensionActionsList);
				this.$imageMaskButton = this.createButton('mk-image-mask-button', 'Use the selected picture to cut a hole in the picture below it', 'Image Mask').appendTo(this.$extensionActionsList);
				this.$blendPanelButton = this.createButton('mk-blend-panel-button', 'Change blend mode', 'Blend').appendTo(this.$extensionActionsList);
				this.$quickSaveButton = this.createButton('mk-quick-save-button', 'Quickly save/load Picmix', 'Quick Save').appendTo(this.$extensionActionsList);
				this.$filtersPanelButton = this.createButton('mk-filters-panel-button', 'More filters', 'Filters').appendTo(this.$extensionActionsList);
				this.$backToFrontButton = this.createButton('mk-back-to-front-button', 'Back to main menu', 'Back').appendTo(this.$extensionActionsList);
				this.$clearFiltersButton = this.createButton('mk-clear-filters-button', 'Clear all filters', 'Clear All').appendTo(this.$filtersActionsList);
				this.$blurPanelButton = this.createButton('mk-blur-panel-button', 'Apply blur or pixelation', 'Blur').appendTo(this.$filtersActionsList);
				this.$duotonePanelButton = this.createButton('mk-duotone-panel-button', 'Apply duotone effect', 'Duotone').appendTo(this.$filtersActionsList);
				this.$rainbowPanelButton = this.createButton('mk-rainbow-panel-button', 'Holographic gradient overlay', 'Holo').appendTo(this.$filtersActionsList);
				this.$imagePanelButton = this.createButton('mk-image-panel-button', 'Saturation, contrast and luminosity', 'Image Settings').appendTo(this.$filtersActionsList);
				this.$cmFiltersPanelButton = this.createButton('mk-cm-filters-panel-button', 'Apply custom color matrix filter', 'CM Filters').appendTo(this.$filtersActionsList);
				this.$backToExtensionButton = this.createButton('mk-back-to-extension-button', 'Back to options', 'Back').appendTo(this.$filtersActionsList);
				this.$layerPanelButton = this.createButton('mk-layer-panel-button', 'Toggle Layer Manager', 'Layers').appendTo('#mk-tools-list');
				this.$effectsPanelButton = $('#mk-effects-panel-button');
				this.$moreButton = this.createButton('mk-paginate-extension-button', 'More options', 'More');
				$('#mk-text-panel-button').after(this.$moreButton);
				$('<li class="extension-settings"><a id="mk-extension-settings-button"><div>Extension Settings</div></a></li>').appendTo('#pages-header ul');
				this.$outlinePanel = this.buildOutlinePanel().appendTo(flipBoxBack);
				this.$blendPanel = this.buildBlendPanel().appendTo(flipBoxBack);
				this.$blurPanel = this.buildBlurPanel().appendTo(flipBoxBack);
				this.$imagePanel = this.buildImagePanel().appendTo(flipBoxBack);
				this.$duotonePanel = this.buildDuotonePanel().appendTo(flipBoxBack);
				this.$rainbowPanel = this.buildRainbowPanel().appendTo(flipBoxBack);
				this.$cmFiltersPanel = this.buildCmFiltersPanel().appendTo(flipBoxBack);
				this.$quickSaveDialog = this.buildQuickSaveDialog().appendTo('body');
				this.$settingsDialog = PicMixMakerExtension.settings.buildDialog().appendTo('body');
				if (!this.hideZoom()) setTimeout(() => this.hideZoom(), 1500);
				this.$rightPanelToggle = $(`
                    <div id="mk-right-panel-toggle" style="display:none;">
                        <button data-view="tools" class="active">Tools</button>
                        <button data-view="layers">Layers</button>
                    </div>
                `).prependTo('#mk-right-panel');
			},
			// accessibility
			setBig(on) {
				document.documentElement.classList.toggle('pfx-big', !!on);
				if (!this.bigWatch) {
					this.bigWatch = true;
					document.addEventListener('drop', (e) => {
						const c = window.maker && window.maker.canvas, el = c && c.upperCanvasEl, wrap = el && (c.wrapperEl || el.parentNode);
						if (!el || !wrap || !(e.target === el || wrap.contains(e.target))) return;
						const r = el.getBoundingClientRect();
						if (!r.width || !r.height || (Math.abs(r.width - el.offsetWidth) < 0.5 && Math.abs(r.height - el.offsetHeight) < 0.5)) return;
						try {
							Object.defineProperty(e, 'offsetX', { value: (e.clientX - r.left) * el.offsetWidth / r.width, configurable: true });
							Object.defineProperty(e, 'offsetY', { value: (e.clientY - r.top) * el.offsetHeight / r.height, configurable: true });
						} catch (err) {
							console.warn('pictweax: could not correct the drop position', err);
						}
					}, true);
					window.addEventListener('resize', PicMixMakerExtension.utils.debounce(() => this.fitBig(), 100));
					window.addEventListener('load', () => this.fitBig());
					setTimeout(() => this.fitBig(), 1500);
				}
				this.fitBig();
			},
			fitBig() {
				const F = PicMixMakerExtension.features, app = document.getElementById('app-container') || document.getElementById('mk-app'), frame = document.getElementById('mk-app') || app;
				if (!app) return;
				app.style.removeProperty('zoom');
				if (document.documentElement.classList.contains('pfx-big')) {
					const w = frame.getBoundingClientRect().width || 1;
					app.style.setProperty('zoom', Math.max(1, Math.min(1.26, (document.documentElement.clientWidth - 16) / w)).toFixed(3));
				}
				const nav = document.getElementById('pages-header');
				if (nav) document.documentElement.style.setProperty('--pfx-layers-top', (nav.getBoundingClientRect().bottom + window.scrollY + 8) / 1.4 + 'px');
				if (window.maker && window.maker.canvas) window.maker.canvas.calcOffset();
				F.favorites.updateDrawer();
				if (F.filterStrength.$wrap) F.filterStrength.position();
				F.layerEditor.positionEye();
				if (F.snapRotate.place) F.snapRotate.place();
			},
			hideZoom() {
				const panel = document.getElementById('mk-right-panel');
				if (!panel) return false;
				const pct = [...panel.querySelectorAll('*')].find(el => !el.children.length && /^\d{1,4}\s?%$/.test(el.textContent.trim()));
				const named = [...panel.querySelectorAll('[id*="zoom" i], [class*="zoom" i]')].filter(el => !el.parentElement.closest('[id*="zoom" i], [class*="zoom" i]'));
				let box = named.length === 1 ? named[0] : null;
				if (!box && pct) {
					for (let a = pct.parentElement; a && a !== panel; a = a.parentElement) {
						if (a.querySelector('canvas, input, #mk-ink-area') || /save|background|move|fill|eraser|drawing|images|text/i.test(a.textContent.replace(/\d+\s?%/, ''))) break;
						if (a.querySelectorAll('a, button, li, span, div').length >= 4) box = a;
					}
				}
				(box ? [box] : named.concat(pct || [])).forEach(el => el.style.setProperty('display', 'none', 'important'));
				return !!(box || named.length || pct);
			},
			createButton(id, title, text) {
				return $(`<li id="${id}" title="${title}"><div><span>${text}</span></div></li>`);
			},
			buildOutlinePanel() {
				return $(`
<div id="mk-outline-panel" class="context-panel context-sections" data-panel-name="outline" style="display: none;"><section data-section="stroke-size"><div class="lines"><div class="line"><label>Outline Size:</label></div><div class="line"><input id="mk-stroke-width-input" type="range" min="0" max="10" step="1" value="0" class="mk-slider"></div></div></section><section data-section="stroke-color"><div class="lines"><div class="line"><label>Outline Color:</label></div><div class="line"><input id="mk-stroke-color-input" type="color" value="#ffffff"></div></div></section></div>
                `);
			},
			buildBlendPanel() {
				const $panel = $(`
<div id="mk-blend-panel" class="context-panel context-sections" data-panel-name="blend" style="display: none;"><section data-section="blend-modes"><ul class="blend-mode-list"></ul></section></div>                `);
				const $list = $panel.find('.blend-mode-list');
				PicMixMakerExtension.features.blendMode.modes.forEach(mode => {
					$(`<li data-mode="${mode}" title="${mode}"><div class="blend-icon-placeholder"></div></li>`).appendTo($list);
				});
				return $panel;
			},
			buildBlurPanel() {
				return $(`
<div id="mk-blur-panel" class="context-panel context-sections" data-panel-name="blur" style="display: none;">
    <section data-section="blur-amount">
        <div class="lines">
            <div class="line"><label>Amount:</label></div>
            <div class="line"><input id="mk-blur-amount-input" type="range" min="0" max="20" step="1" value="0" class="mk-slider"></div>
        </div>
    </section>
    <section data-section="blur-type">
        <div class="lines">
            <div class="line" style="justify-content: center; display: flex; align-items: center; gap: 10px;">
                <label>Blur</label>
                <label class="mk-toggle-switch">
                  <input type="checkbox" id="mk-blur-type-toggle">
                  <span class="mk-toggle-slider"></span>
                </label>
                <label>Pixelate</label>
            </div>
        </div>
    </section>
</div>
                `);
			},
			buildImagePanel() {
				const row = (id, label) => `
    <section data-section="${id}">
        <div class="lines">
            <div class="line"><label>${label}:</label></div>
            <div class="line"><input id="mk-image-${id}-input" type="range" min="-100" max="100" step="1" value="0" class="mk-slider"></div>
        </div>
    </section>`;
				return $(`
<div id="mk-image-panel" class="context-panel context-sections" data-panel-name="image" style="display: none;">${row('saturation', 'Saturation')}${row('contrast', 'Contrast')}${row('luminosity', 'Luminosity')}
</div>
                `);
			},
			buildRainbowPanel() {
				return $(`
			<div id="mk-rainbow-panel" class="context-panel pfx-grad-panel" data-panel-name="rainbow" style="display: none;">
			  <div class="pfx-grad-row">
			    <section class="pfx-grad-sec">
			      <div class="pfx-grad-head">
			        <span class="pfx-grad-label pfx-grad-pick" data-kind="rainbow">Rainbow</span>
			        <label class="mk-toggle-switch pfx-mini-toggle" title="Rainbow gradient, Overlay blend">
			          <input type="checkbox" id="mk-rainbow-enable-toggle">
			          <span class="mk-toggle-slider"></span>
			        </label>
			        <button type="button" class="pfx-grad-edit" data-kind="rainbow" title="Opacity, Tint, Rotation">Adjust &rsaquo;</button>
			      </div>
			      <div class="pfx-swatch pfx-rainbow-swatch pfx-grad-pick" data-kind="rainbow"></div>
			    </section>
			    <section class="pfx-grad-sec">
			      <div class="pfx-grad-head">
			        <span class="pfx-grad-label pfx-grad-pick" data-kind="gradient">Gradient</span>
			        <label class="mk-toggle-switch pfx-mini-toggle" title="Two-colour gradient, Overlay blend">
			          <input type="checkbox" id="mk-gradient-enable-toggle">
			          <span class="mk-toggle-slider"></span>
			        </label>
			        <button type="button" class="pfx-grad-edit" data-kind="gradient" title="Colours, Opacity, Tint, Rotation">Adjust &rsaquo;</button>
			      </div>
			      <div class="pfx-swatch pfx-grad-swatch pfx-grad-pick" data-kind="gradient"></div>
			    </section>
			  </div>
			</div>
			<div id="mk-rainbow-edit-panel" class="context-panel pfx-grad-panel" data-panel-name="rainbow-edit" style="display: none;">
			  <div class="pfx-grad-row">
			    <section class="pfx-grad-sec pfx-grad-title">
			      <div class="pfx-grad-colors">
			        <input type="color" id="mk-grad-color1" value="#ff5fae" title="Start colour">
			        <input type="color" id="mk-grad-color2" value="#3d7bff" title="End colour">
			      </div>
			      <button type="button" class="pfx-grad-swap" title="Reverse: swap the two colours">&#8645;</button>
			    </section>
			    <section class="pfx-grad-sec">
			      <span class="pfx-grad-label">Opacity:</span>
			      <input type="range" id="mk-grad-opacity" class="pfx-grad-slider" min="0" max="100" step="1" value="50">
			    </section>
			    <section class="pfx-grad-sec">
			      <span class="pfx-grad-label">Tint:</span>
			      <input type="range" id="mk-grad-tint" class="pfx-grad-slider pfx-hue" min="0" max="359" step="1" value="0">
			    </section>
			    <section class="pfx-grad-sec">
			      <span class="pfx-grad-label">Rotation:</span>
			      <input type="range" id="mk-grad-rotation" class="pfx-grad-slider" min="0" max="359" step="1" value="0">
			    </section>
			    <section class="pfx-grad-sec">
			      <span class="pfx-grad-label">Size:</span>
			      <input type="range" id="mk-grad-size" class="pfx-grad-slider" min="10" max="300" step="5" value="100">
			    </section>
			    <div class="pfx-grad-note" title="This sticker takes a while to redraw (a big animated sticker has many frames), so it updates when you let go of the slider instead of while you drag."><span>Large Sticker:<br>Live preview<br>disabled</span></div>
			  </div>
			</div>
				`);
			},
			buildDuotonePanel() {
				return $(`
<div id="mk-duotone-panel" class="context-panel context-sections" data-panel-name="duotone" style="display: none;">
    <section data-section="duotone-enable">
        <div class="lines">
            <div class="line" style="justify-content: center; display: flex; align-items: center; gap: 10px;">
                <label>Enable Duotone</label>
                <label class="mk-toggle-switch">
                  <input type="checkbox" id="mk-duotone-enable-toggle">
                  <span class="mk-toggle-slider"></span>
                </label>
            </div>
        </div>
    </section>
    <section data-section="duotone-colors">
        <div class="lines">
            <div class="line">
                <label>Highlights:</label>
                <input id="mk-duotone-color1-input" type="color" value="#E9749C">
            </div>
            <div class="line">
                <label>Shadows:</label>
                <input id="mk-duotone-color2-input" type="color" value="#243E82">
            </div>
        </div>
    </section>
</div>
                `);
			},
			buildCmFiltersPanel() {
				const $panel = $(`
                    <div id="mk-cm-filters-panel" class="context-panel context-sections" data-panel-name="cm-filters" style="display: none;">
                        <section data-section="cm-filters-list">
                            <ul class="cm-filters-list"></ul>
                        </section>
                        <input type="file" id="mk-cm-upload-input" accept=".json,.txt" style="display:none;" />
                    </div>
                `);
				const $list = $panel.find('.cm-filters-list');
				PicMixMakerExtension.features.cmFilters.filters.forEach((filter, index) => {
					const matrix = filter.matrix;
                    const svgFilter = `<svg xmlns="http://www.w3.org/2000/svg"><filter id="cm-filter-${index}"><feColorMatrix type="matrix" values="${matrix.join(' ')}" /></filter></svg>`;
                    const filterUrl = `url('data:image/svg+xml;base64,${window.btoa(svgFilter)}#cm-filter-${index}')`;

					$(`<li data-filter-name="${filter.name}" title="${filter.name}"><div class="filter-icon-placeholder" style="background-image: url('https://www.picmix.com/css/maker/filter-icon.jpg'); filter: ${filterUrl};"></div></li>`).appendTo($list);
				});
				$(`<li id="mk-cm-upload-button" title="Upload custom filter" style="display: none;"><div class="filter-icon-placeholder" style="border: 2px dashed #ccc; display: flex; align-items: center; justify-content: center; font-size: 24px; color: #ccc;">+</div></li>`).appendTo($list);
				return $panel;
			},
			buildQuickSaveDialog() {
				return $(`
<div id="mk-quick-save-dialog" class="mk-dialog" style="display:none;"><div class="mk-dialog-content"><h3>Quick Save/Load</h3><ul id="mk-save-slots"></ul><button id="mk-save-dialog-close">&times;</button><input type="file" id="mk-import-slot-data-input" accept=".json" style="display:none;" /></div></div>                `);
			},
			bindEvents() {
				this.$moreButton.on('click', () => {
					$('.flip-box-front').hide();
					this.$flipBoxExtension.show();
				});
				this.$backToFrontButton.on('click', () => {
					this.$flipBoxExtension.hide();
					this.$flipBoxFilters.hide();
					$('.flip-box-front').show();
				});
				this.$filtersPanelButton.on('click', () => {
					this.$flipBoxExtension.hide();
					this.$flipBoxFilters.show();
				});
				this.$backToExtensionButton.on('click', () => {
					this.$flipBoxFilters.hide();
					this.$flipBoxExtension.show();
				});
				this.$layerPanelButton.on('click', () => {
					const PME = PicMixMakerExtension;
					PME.features.layerEditor.toggle();
					if (PME.settings.get('layerWindowStyle') === 'bottom' && typeof window.setAppContainer === 'function') {
						window.setAppContainer();
					}
				});
				this.$rightPanelToggle.on('click', 'button', (e) => {
					const $button = $(e.currentTarget);
					if ($button.hasClass('active')) return;
					this.$rightPanelToggle.find('button').removeClass('active');
					$button.addClass('active');
					const view = $button.data('view');
					$('#mk-right-panel').removeClass('show-tools show-layers').addClass(`show-${view}`);
					const layers = PicMixMakerExtension.features.layerEditor;
					if (layers.$eye) layers.positionEye();
					window.maker.canvas.calcOffset();
					if (view !== 'tools') return layers.$panel && layers.update();
					setTimeout(() => {
						const canvas = window.maker.canvas;
						if (!canvas.getActiveObject()) return;
						canvas.discardActiveObject();
						canvas.requestRenderAll();
						if (layers.$eye) layers.positionEye();
					}, 0);
				});
				const openPanel = (panelName) => {
					$('.context-panel').hide();
					$('#mk-context-panel').addClass('show-back-face');
					$(`[data-panel-name="${panelName}"]`).show();
				};
				this.$outlinePanelButton.on('click', () => openPanel('outline'));
				this.$blendPanelButton.on('click', () => openPanel('blend'));
				this.$blurPanelButton.on('click', () => openPanel('blur'));
				this.$duotonePanelButton.on('click', () => openPanel('duotone'));
				this.$rainbowPanelButton.on('click', () => openPanel('rainbow'));
				this.$imagePanelButton.on('click', () => openPanel('image'));
				this.$cmFiltersPanelButton.on('click', () => openPanel('cm-filters'));
				this.$clearFiltersButton.on('click', () => PicMixMakerExtension.features.clearFilters.apply());
				$('#mk-close-panel-button').on('click', () => {
					$('#mk-context-panel').removeClass('show-back-face');
					$('.context-panel').hide();
				});
				$('#mk-context-panel').on('transitionend', function() {
					const pointerEvents = $(this).hasClass('show-back-face') ? 'none' : 'auto';
					$('#mk-extension-actions-list').css('pointer-events', pointerEvents);
					$('#mk-filters-actions-list').css('pointer-events', pointerEvents);
				});
				$('#mk-extension-settings-button').on('click', () => PicMixMakerExtension.settings.openDialog());
			},
			injectCSS() {
				$(`<style>${this.getCSS()}</style>`).appendTo('head');
			},
			getCSS: () => `
#app-container.layers-bottom-mode {
  height: 800px;
}
.flip-box-extension, .flip-box-filters {
  width: 100%;
  height: 100%;
  text-align: center;
  backface-visibility: hidden;
  position: absolute;
  top: 0;
  display: none;
  list-style: none;
  user-select: none;
  border-radius: 8px;
  box-shadow: 0 0 6px 0 rgb(0 0 0 / 0.35);
  overflow: hidden;
  transform-style: preserve-3d;
  background: #fff;
}
#mk-extension-actions-list, #mk-filters-actions-list {
  float: left;
  list-style: none;
  height: 100%;
  user-select: none;
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  width: 100%;
}
#mk-extension-actions-list li, #mk-filters-actions-list li {
  flex: 1;
  text-align: center;
  cursor: pointer;
  height: 100%;
  position: relative;
  border-right: 1px #ddd solid;
  box-shadow: inset 1px 0 0 0 rgb(255 255 255);
  background: linear-gradient(
    to bottom,
    rgb(255 255 255) 20%,
    rgb(240 240 240) 100%
  );
}
#mk-extension-actions-list li:last-child, #mk-filters-actions-list li:last-child {
  border-right: 0;
}
#mk-extension-actions-list li:active:before, #mk-filters-actions-list li:active:before {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: linear-gradient(
    to bottom,
    rgb(240 240 240) 0,
    rgb(255 255 255) 100%
  );
}
#mk-extension-actions-list li.disabled, #mk-filters-actions-list li.disabled,
.context-panel.disabled {
  pointer-events: none;
  opacity: 0.35;
}
#mk-cm-filters-panel .cm-filters-list li.disabled {
  pointer-events: none;
  opacity: 0.35;
}
#mk-extension-actions-list li div, #mk-filters-actions-list li div {
  float: left;
  width: 100%;
  height: 100%;
  padding-bottom: 2px;
  background-repeat: no-repeat;
  background-position: center 7px;
  background-size: 42px 27px;
  position: relative;
}
#mk-extension-actions-list li div span, #mk-filters-actions-list li div span {
  position: absolute;
  left: 0;
  bottom: 3px;
  padding: 0 2px;
  width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 10px;
}
#mk-outline-panel .context-panel.context-sections section,
#mk-blend-panel .context-panel.context-sections section,
#mk-blur-panel .context-panel.context-sections section,
#mk-image-panel .context-panel.context-sections section,
#mk-duotone-panel .context-panel.context-sections section,
#mk-rainbow-panel .context-panel.context-sections section,
#mk-cm-filters-panel .context-panel.context-sections section {
  display: block;
  width: 100%;
  border-left: none;
  box-shadow: none;
  padding: 0 16px;
}
#mk-blend-panel .blend-mode-list {
  display: flex;
  flex-wrap: wrap;
  list-style: none;
  padding: 0;
  margin: 0;
  overflow-y: scroll;
  max-height: 60px;
  justify-content: center;
}
#mk-blend-panel .blend-mode-list li {
  width: 12%;
  text-align: center;
  cursor: pointer;
  padding: 10px 0;
  font-size: 12px;
  position: relative;
}
#mk-blend-panel .blend-mode-list li div {
  width: 40px;
  height: 40px;
  background-size: contain;
  background-repeat: no-repeat;
  background-position: center;
  border-radius: 10px;
  margin: 0 auto;
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.1);
}
#mk-blend-panel .blend-mode-list li.active div {
  box-shadow: 0 0 0 3px #007bff;
}
#mk-cm-filters-panel .cm-filters-list {
    display: flex;
    width: 540px;
    flex-wrap: wrap;
    list-style: none;
    padding: 0;
    margin: 0;
    overflow-y: auto;
    max-height: 50px;
    justify-content: center;
}
#mk-cm-filters-panel .cm-filters-list li {
    width: 8%;
    text-align: center;
    cursor: pointer;
    padding: 0;
    font-size: 10px;
    position: relative;
}
#mk-cm-filters-panel .cm-filters-list li .filter-icon-placeholder {
    width: 40px;
    height: 40px;
    background-size: contain;
    background-repeat: no-repeat;
    background-position: center;
    border-radius: 50%;
    margin: 0 auto 2px;
    box-shadow: inset 0 0 0 1px rgba(0,0,0,0.1);
    background-color: #eee;
}
#mk-cm-filters-panel .cm-filters-list li.active .filter-icon-placeholder {
    box-shadow: 0 0 0 3px #007bff;
}
#mk-cm-filters-panel .cm-filters-list li span {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    display: block;
    width: 100%;
}
[data-section="duotone-colors"] .lines {
  display: contents;
}
[data-section="duotone-colors"] .line {
  display: grid;
}
.mk-dialog {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgb(0 0 0 / 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;
}
.mk-dialog-content {
  background-color: var(--pfx-bg, #fff);
  color: var(--pfx-text, #000);
  padding: 20px;
  border-radius: 10px;
  box-shadow: 0 4px 8px rgb(0 0 0 / 0.2);
  width: 90%;
  max-width: 600px;
  text-align: left;
  position: relative;
}
#mk-settings-dialog .mk-dialog-content {
  max-width: 600px;
  max-height: 92vh;
  overflow-y: auto;
  box-sizing: border-box;
}
#mk-settings-dialog-close,
#mk-save-dialog-close {
  position: absolute;
  top: 10px;
  right: 15px;
  font-size: 24px;
  border: none;
  color: var(--pfx-text, #000);
  background: #fff0;
  cursor: pointer;
}
.mk-dialog-content h3 {
  text-align: center;
  margin-top: 0;
}
.mk-dialog-content p {
  text-align: center;
}
#mk-save-slots {
  list-style: none;
  padding: 0;
  margin: 20px 0;
}
.mk-save-slot {
  display: flex;
  align-items: center;
  border: 1px solid var(--pfx-border, #ddd);
  border-radius: 5px;
  padding: 10px;
  margin-bottom: 10px;
  gap: 10px;
}
.mk-save-slot.autosave-slot {
  background-color: var(--pfx-active-bg, #f0f8ff);
}
.mk-save-slot .slot-title {
  flex-grow: 1;
  text-align: left;
  font-weight: 700;
}
.mk-save-slot .slot-thumbnail {
  width: 60px;
  height: 60px;
  object-fit: contain;
  border: 1px solid var(--pfx-border, #ddd);
  border-radius: 3px;
  background-color: var(--pfx-raised, #f9f9f9);
}
.mk-save-slot .slot-actions {
  display: flex;
  gap: 10px;
}
.mk-save-slot button {
  padding: 5px 10px;
  cursor: pointer;
  border: 1px solid var(--pfx-border, #ddd);
  background-color: var(--pfx-raised, #f9f9f9);
  color: var(--pfx-text, #000);
  border-radius: 5px;
}
.mk-save-slot button:hover {
  background-color: var(--pfx-hover, #f0f0f0);
}
.settings-section {
  margin-bottom: 20px;
  padding-bottom: 15px;
  border-bottom: 1px solid var(--pfx-border, #ddd);
}
.settings-section:last-of-type {
  border-bottom: none;
  margin-bottom: 0;
}
.settings-section h4 {
  margin-top: 0;
  margin-bottom: 15px;
}
.pfx-themes { position: relative; }
.pfx-themes h4 { text-align: center; }
.pfx-theme-grid { display: flex; flex-wrap: wrap; justify-content: flex-start; gap: 14px 16px; margin-bottom: 16px; }
.pfx-theme-grid:empty { display: none; }
.pfx-theme { width: 96px; display: flex; flex-direction: column; align-items: center; gap: 6px; cursor: pointer; }
.pfx-theme-sw { width: 81px; height: 81px; border-radius: 3px; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.25); }
.pfx-theme-sw i { flex: 1; display: flex; align-items: center; justify-content: center; font-size: 11px; font-style: normal; font-weight: 600; line-height: 1; }
.pfx-theme-sw i.pfx-theme-auto { background: #fff; color: #000; }
.pfx-theme-sw i.pfx-theme-auto.pfx-dark { background: #1d1d1f; color: #fff; }
.pfx-theme-name { max-width: 96px; font-size: 12px; line-height: 1.2; color: var(--pfx-text, #000); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mk-color-buttons button { margin: 0 5px; }
.setting-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
}
.setting-item > div:first-of-type {
  max-width: 70%;
}
.setting-item > div:first-of-type > label {
  display: block;
  margin-bottom: 4px;
}
.setting-item label {
  font-weight: 500;
}
.setting-item small {
  font-size: 11px;
  color: var(--pfx-muted, #666);
  margin-top: 4px;
  display: block;
}

.mk-button-danger {
    background-color: #e85449 !important;
    color: #fff;
    border-radius: 4px;
    padding: 5px;
    border: 0px;
}
.mk-button-danger:hover {
  background-color: #9d362f !important;
}
#mk-settings-data-buttons button, .mk-local-fav-buttons button, .mk-color-buttons button {
  margin-right: 10px;
    border-radius: 4px;
    padding: 5px;
    border: 0px;
    color: var(--pfx-text, #000);
    background-color: var(--pfx-hover, #f0f0f0);
}
#mk-settings-data-buttons button:hover, .mk-local-fav-buttons button:hover, .mk-color-buttons button:hover {
    background-color: var(--pfx-border, #ddd);
}
#mk-local-fav-bar {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 2px 6px 3px;
  flex-wrap: wrap;
  font-size: 11px;
}
#mk-local-fav-bar .lf-open, #mk-local-fav-bar .lf-save-shown { white-space: nowrap; flex: 0 1 auto; line-height: 16px; height: 22px; box-sizing: border-box; }
#mk-local-fav-bar button {
  border: 1px solid var(--pfx-border, #3b3c42);
  background: var(--pfx-raised, #2a2b30);
  border-radius: 5px;
  padding: 2px 6px;
  cursor: pointer;
  font-size: 11px;
  color: var(--pfx-text, #e8e8e8);
}
#mk-local-fav-bar button:hover {
  background: var(--pfx-hover, #3a3b42);
}
#pictweax-fav-tab {
  position: absolute;
  z-index: 5;
  width: 22px;
  height: 72px;
  box-sizing: border-box;
  background: var(--pfx-bg, #1c1d21);
  border: 1px solid var(--pfx-border, #3b3c42);
  border-right: 0;
  border-radius: 10px 0 0 10px;
  box-shadow: -3px 2px 10px rgb(0 0 0 / 0.35);
  color: var(--pfx-text, #e8e8e8);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  user-select: none;
  font-family: sans-serif;
}
#pictweax-fav-drawer .pfx-unfav, .stamp-favorite-button { display: inline-block; transition: transform 0.15s; }
#pictweax-fav-drawer .pfx-rename-btn svg { transition: transform 0.15s; }
#pictweax-fav-drawer .pfx-unfav:hover, .stamp-favorite-button:hover { transform: rotate(-14deg); }
#pictweax-fav-drawer .pfx-rename-btn:hover svg { transform: rotate(14deg); }
#pictweax-fav-tab .pfx-star { transform: none !important; animation: none !important; }
html.pfx-still :is(#pictweax-fav-drawer, #pictweax-fav-tab, #pictweax-layers-panel, #pfx-layers-bar, #pfx-strength-wrap, #pfx-eye-btn, #mk-settings-dialog, .stamp-favorite-button), html.pfx-still :is(#pictweax-fav-drawer, #pictweax-fav-tab, #pictweax-layers-panel, #pfx-layers-bar, #pfx-strength-wrap, #pfx-eye-btn, #mk-settings-dialog, .stamp-favorite-button) * { transition: none !important; animation: none !important; }
html.pfx-still .mk-toggle-slider, html.pfx-still .mk-toggle-slider:before { transition: none !important; }
html.pfx-still :is(#pictweax-fav-drawer .pfx-unfav, .stamp-favorite-button, #pictweax-fav-drawer .pfx-rename-btn svg) { transform: none !important; }
html.pfx-still #pictweax-fav-drawer .pfx-ftile:not(.pfx-fdrop):hover .pfx-fshut { display: block; }
html.pfx-still #pictweax-fav-drawer .pfx-ftile:not(.pfx-fdrop):hover .pfx-fopen { display: none; }
html.pfx-still #pictweax-fav-drawer .pfx-ftile:not(.pfx-fdrop):hover .pfx-fcount { top: 56%; font-style: normal; }
html.pfx-still #pictweax-layers-list .pfx-lock-btn:hover .pfx-lock-now { display: block; }
html.pfx-still #pictweax-layers-list .pfx-lock-btn:hover .pfx-lock-peek { display: none; }
#pictweax-fav-tab .pfx-star { color: var(--pfx-used, var(--pfx-star, #FFD700)); font-size: 13px; line-height: 1; }
#pictweax-fav-tab .pfx-arrow { font-size: 18px; line-height: 1; }
#pictweax-fav-drawer {
  position: absolute;
  z-index: 5;
  box-sizing: border-box;
  background: var(--pfx-bg, #1c1d21);
  border: 1px solid var(--pfx-border, #3b3c42);
  border-radius: 10px;
  box-shadow: 0 6px 24px rgb(0 0 0 / 0.45);
  color: var(--pfx-text, #e8e8e8);
  font-family: sans-serif;
  font-size: 12px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
#pictweax-fav-drawer .pfx-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-weight: 700;
}
#pictweax-fav-drawer .pfx-count { font-weight: 400; color: var(--pfx-muted, #aaa); }
#pictweax-fav-drawer .pfx-title { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#pictweax-fav-drawer .pfx-folder-btn { flex: none; width: 22px; height: 22px; margin: 0 auto; padding: 2px; border: 0; border-radius: 5px; background: none; color: var(--pfx-text, #e8e8e8); cursor: pointer; }
#pictweax-fav-drawer .pfx-folder-btn svg { width: 100%; height: 100%; display: block; pointer-events: none; }
#pictweax-fav-drawer .pfx-ftile { position: relative; min-width: 0; aspect-ratio: 1 / 1; box-sizing: border-box; padding: 6px 3px 3px; background: none; border-radius: 4px; cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; color: var(--pfx-text, #e8e8e8); touch-action: none; }
#pictweax-fav-drawer .pfx-ftile.pfx-fdragging { opacity: 0.45; }
#pictweax-fav-drawer .pfx-ftile.pfx-fdrop-before { box-shadow: inset 7px 0 0 #426ae3; }
#pictweax-fav-drawer .pfx-ftile.pfx-fdrop-after { box-shadow: inset -7px 0 0 #426ae3; }
#pictweax-fav-drawer .pfx-ficon { position: relative; width: 72%; flex: none; pointer-events: none; color: var(--pfx-border, #3b3c42); }
#pictweax-fav-drawer .pfx-ficon svg { width: 100%; height: auto; display: block; }
#pictweax-fav-drawer .pfx-fopen, #pictweax-fav-drawer .pfx-ftile:hover .pfx-fshut, #pictweax-fav-drawer .pfx-ftile.pfx-fdrop .pfx-fshut { display: none; }
#pictweax-fav-drawer .pfx-ftile:hover .pfx-fopen, #pictweax-fav-drawer .pfx-ftile.pfx-fdrop .pfx-fopen { display: block; }
#pictweax-fav-drawer .pfx-fname { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; line-height: 1.2; }
#pictweax-fav-drawer .pfx-fcount { position: absolute; left: 0; right: 0; top: 56%; transform: translateY(-50%); text-align: center; color: var(--pfx-text, #e8e8e8); font-size: 11px; font-weight: 700; line-height: 1; }
#pictweax-fav-drawer .pfx-ftile:hover .pfx-fcount, #pictweax-fav-drawer .pfx-ftile.pfx-fdrop .pfx-fcount { top: 66%; font-style: italic; }
#pictweax-fav-drawer .pfx-ftag { position: absolute; top: 1px; right: 4px; color: var(--pfx-muted, #aaa); font-size: 11px; font-weight: 700; line-height: 1.1; }
#pictweax-fav-drawer .pfx-takeout { position: absolute; left: 2px; bottom: 2px; width: 14px; height: 14px; padding: 0; border: 0; background: none; color: var(--pfx-text, #e4e4e4); cursor: pointer; line-height: 0; }
#pictweax-fav-drawer .pfx-takeout svg { width: 14px; height: 14px; display: block; pointer-events: none; transform: scaleX(-1); filter: drop-shadow(0 0 1px #000) drop-shadow(0 0 1px #000); }
#pictweax-fav-drawer .pfx-folder-box .pfx-modes { display: flex; flex-direction: column; gap: 3px; font-size: 11px; }
#pictweax-fav-drawer .pfx-folder-box .pfx-match { display: flex; flex-direction: column; gap: 2px; margin-left: 16px; }
#pictweax-fav-drawer .pfx-folder-box .pfx-keep { display: flex; flex-direction: column; gap: 2px; margin-top: 3px; padding-top: 5px; border-top: 1px solid var(--pfx-border, #3b3c42); }
#pictweax-fav-drawer .pfx-folder-box .pfx-words { display: flex; flex-direction: column; gap: 2px; margin-left: 32px; }
:is(#pictweax-fav-drawer, #mk-settings-dialog) .pfx-rename .pfx-save:disabled { opacity: 0.45; cursor: default; }
#pictweax-fav-drawer .pfx-folder-box label { display: flex; align-items: center; gap: 4px; cursor: pointer; }
#pictweax-fav-drawer .pfx-folder-box input[type="radio"] { flex: none; width: auto; margin: 0; padding: 0; border: 0; background: none; accent-color: var(--pfx-accent, var(--pfx-border, #3b3c42)); }
#pictweax-fav-drawer .pfx-folder-box label { justify-content: flex-start; text-align: left; line-height: 1.3; }
:is(#pictweax-fav-drawer, #mk-settings-dialog) .pfx-folder-menu { width: auto !important; padding: 4px; gap: 3px; }
:is(#pictweax-fav-drawer, #mk-settings-dialog) .pfx-folder-menu button { text-align: center; }
#pictweax-fav-drawer .pfx-title { cursor: pointer; }
#pictweax-fav-drawer .pfx-view-arrow { display: inline-block; margin-right: 5px; font-size: 0.8em; color: var(--pfx-text, #e8e8e8); transition: transform 0.15s; }
#pictweax-fav-drawer.pfx-menu-open .pfx-view-arrow { transform: rotate(180deg); }
#pictweax-fav-drawer .pfx-view-menu { white-space: nowrap; z-index: 20; }
#pictweax-fav-drawer .pfx-view-menu button { text-align: left; }
#pictweax-fav-drawer .pfx-view-menu button.pfx-on { border-color: var(--pfx-accent, var(--pfx-text, #e8e8e8)); font-weight: 700; }
#pictweax-fav-drawer .pfx-unfav.pfx-off { color: var(--pfx-muted, #aaa); }
#pictweax-fav-drawer .pfx-close {
  background: none; border: 0; color: var(--pfx-muted, #aaa); font-size: 18px; cursor: pointer; line-height: 1; padding: 0 2px;
}
#pictweax-fav-drawer .pfx-search {
  width: 100%; box-sizing: border-box; background: var(--pfx-raised, #2a2b30); border: 1px solid var(--pfx-border, #3b3c42);
  border-radius: 5px; color: var(--pfx-text, #e8e8e8); padding: 4px 6px; font-size: 12px;
}
#pictweax-fav-drawer .pfx-grid {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-auto-rows: min-content;
  align-content: start;
  gap: 6px;
  margin-right: -7px;
  padding-right: 10px;
  scrollbar-width: thin;
  scrollbar-color: #fff0 var(--pfx-bg, #1c1d21);
}
#pictweax-fav-drawer .pfx-grid:is(:hover, .pfx-scrolling) { scrollbar-color: color-mix(in srgb, var(--pfx-text, #e8e8e8) 22%, var(--pfx-bg, #1c1d21)) var(--pfx-bg, #1c1d21); }
#pictweax-fav-drawer .pfx-tile {
  position: relative;
  aspect-ratio: 1 / 1;
  background: var(--pfx-raised, #2a2b30);
  border-radius: 4px;
  cursor: grab;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}
#pictweax-fav-drawer .pfx-tile:active { cursor: grabbing; }
#pictweax-fav-drawer .pfx-tile img { max-width: 90%; max-height: 90%; object-fit: contain; pointer-events: none; }
#pictweax-fav-drawer .pfx-unfav {
  position: absolute; top: 1px; right: 2px; background: none; border: 0; padding: 0;
  color: var(--pfx-used, #FFD700); font-size: 12px; cursor: pointer; text-shadow: 0 0 1px rgb(0 0 0 / 0.6), 0 0 3px color-mix(in srgb, var(--pfx-used, #FFD700) 80%, transparent); line-height: 1;
}
#pictweax-fav-drawer .pfx-rename-btn {
  position: absolute !important; top: 1px !important; left: 2px !important; z-index: 1;
  width: 12px !important; height: 12px !important; min-width: 0 !important; min-height: 0 !important;
  margin: 0 !important; padding: 0 !important; background: none !important; border: 0 !important;
  display: block !important; visibility: visible !important; opacity: 1 !important;
  color: var(--pfx-text, #e4e4e4); cursor: pointer; line-height: 0;
}
#pictweax-fav-drawer .pfx-rename-btn svg {
  width: 12px; height: 12px; display: block; pointer-events: none;
  filter: drop-shadow(0 0 1px rgb(0 0 0 / 0.6)) drop-shadow(0 0 2px color-mix(in srgb, var(--pfx-used, #FFD700) 80%, transparent));
}
#pictweax-fav-drawer .pfx-tile.pfx-renamed .pfx-rename-btn,
#pictweax-fav-drawer .pfx-rename-btn:hover { color: var(--pfx-used, #FFD700); }
:is(#pictweax-fav-drawer, #mk-settings-dialog) .pfx-rename {
  position: absolute; z-index: 2; width: 200px; box-sizing: border-box; padding: 7px;
  background: var(--pfx-bg, #1c1d21); border: 1px solid var(--pfx-border, #3b3c42); border-radius: 7px; box-shadow: 0 6px 18px rgb(0 0 0 / 0.5);
  display: flex; flex-direction: column; gap: 5px;
}
:is(#pictweax-fav-drawer, #mk-settings-dialog) .pfx-rename input {
  width: 100%; box-sizing: border-box; background: var(--pfx-raised, #2a2b30); border: 1px solid var(--pfx-border, #3b3c42); border-radius: 4px;
  color: var(--pfx-text, #e8e8e8); padding: 4px 6px; font-size: 12px; user-select: text;
}
#pictweax-fav-drawer .pfx-rename .pfx-orig { color: var(--pfx-muted, #aaa); font-size: 10px; line-height: 1.3; word-break: break-word; }
:is(#pictweax-fav-drawer, #mk-settings-dialog) .pfx-rename .pfx-row { display: flex; gap: 5px; justify-content: flex-end; }
:is(#pictweax-fav-drawer, #mk-settings-dialog) .pfx-rename button {
  border: 1px solid var(--pfx-border, #3b3c42); background: var(--pfx-raised, #2a2b30); color: var(--pfx-text, #e8e8e8); border-radius: 4px; padding: 2px 8px; font-size: 11px; cursor: pointer;
}
:is(#pictweax-fav-drawer, #mk-settings-dialog) .pfx-rename button.pfx-save { border-color: var(--pfx-accent, var(--pfx-border, #3b3c42)); color: var(--pfx-accent, var(--pfx-text, #e8e8e8)); }
:is(#pictweax-fav-drawer, #mk-settings-dialog) .pfx-rename button:hover { background: var(--pfx-hover, #3a3b42); }
#pictweax-fav-drawer .pfx-empty { color: var(--pfx-muted, #aaa); text-align: center; padding: 16px 8px; line-height: 1.4; }
#pictweax-fav-drawer .pfx-hint { color: var(--pfx-faint, #888); font-size: 10px; text-align: center; }
#pictweax-fav-drawer .pfx-tile.pfx-pending::after {
  content: ''; position: absolute; left: 4px; bottom: 4px; width: 7px; height: 7px; border-radius: 50%;
  background: var(--pfx-border, #3b3c42); box-shadow: 0 0 0 1px rgb(0 0 0 / 0.6);
}
#pictweax-fav-drawer { user-select: none; }
#pictweax-fav-drawer .pfx-tile { touch-action: none; }
#pictweax-fav-ghost {
  position: fixed; z-index: 100000; pointer-events: none; width: 64px; height: 64px; object-fit: contain;
  opacity: 0.85; transform: translate(-50%, -50%); filter: drop-shadow(0 3px 6px rgb(0 0 0 / 0.5));
}
body.pfx-dragging, body.pfx-dragging * { cursor: grabbing !important; }
.pfx-drop-target { outline: 2px dashed var(--pfx-used, #FFD700); outline-offset: 3px; }
#mk-local-fav-bar .lf-pager {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.mk-settings-tabs {
  display: flex;
  border-bottom: 1px solid var(--pfx-border, #ddd);
  margin-bottom: 20px;
  background-color: var(--pfx-raised, #f9f9f9);
  border-top-left-radius: 5px;
  border-top-right-radius: 5px;
}
.mk-settings-tab {
  padding: 10px 15px;
  cursor: pointer;
  border: 1px solid #fff0;
  border-bottom: none;
  margin-bottom: -1px;
  color: var(--pfx-muted, #666);
  font-size: 14px;
}
.mk-settings-tab:hover {
  background-color: var(--pfx-hover, #f0f0f0);
}
.mk-settings-tab.active {
  background-color: var(--pfx-bg, #fff);
  border-color: var(--pfx-border, #ddd);
  border-bottom-color: var(--pfx-bg, #fff);
  border-top-left-radius: 5px;
  border-top-right-radius: 5px;
  font-weight: 500;
  color: var(--pfx-text, #000);
}
.mk-settings-tab-content {
  display: none;
  padding: 0 5px;
}
.mk-settings-tab-content.active {
  display: block;
}
#mk-settings-dialog .mk-dialog-content {
  padding-bottom: 15px;
}
.pfx-color-setting { display: flex; align-items: center; gap: 10px; }
.pfx-color-setting .pfx-auto { display: flex; align-items: center; gap: 4px; margin: 0; font-weight: 400; cursor: pointer; }
.pfx-color-setting input[type="color"] { width: 44px; height: 28px; padding: 0; border: 1px solid var(--pfx-border, #ddd); border-radius: 5px; background: none; cursor: pointer; }
.pfx-color-setting input[type="color"]:disabled { opacity: 0.45; cursor: default; }
.mk-radio-group label {
  display: block;
  margin-bottom: 8px;
  cursor: pointer;
  font-weight: 400;
}
.mk-radio-group input {
  margin-right: 8px;
  vertical-align: middle;
}
.mk-toggle-switch {
  position: relative;
  display: inline-block;
  width: 50px;
  height: 28px;
}
.mk-toggle-switch input {
  opacity: 0;
  width: 0;
  height: 0;
}
.mk-toggle-slider {
  position: absolute;
  cursor: pointer;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: var(--pfx-off);
  transition: 0.4s;
  border-radius: 28px;
}
.mk-toggle-slider:before {
  position: absolute;
  content: "";
  height: 20px;
  width: 20px;
  left: 4px;
  bottom: 4px;
  background-color: var(--pfx-bg, #fff) !important;
  transition: 0.4s;
  border-radius: 50%;
}
input:checked + .mk-toggle-slider {
  background-color: var(--pfx-on);
}
html { --pfx-off: color-mix(in srgb, var(--pfx-bg, #fff) 80%, #000); --pfx-on: #2196f3; }
html.pfx-ink { --pfx-on: var(--pfx-text); }
html.pfx-accent { --pfx-on: var(--pfx-accent); }
.pfx-color-setting .pfx-auto input[type="checkbox"], .mk-radio-group input[type="radio"] {
  appearance: none; -webkit-appearance: none; position: relative; flex: none; width: 1.05em; height: 1.05em; padding: 0; box-sizing: border-box;
  border: 1px solid var(--pfx-border, #888); border-radius: 3px; background: var(--pfx-off); vertical-align: middle; cursor: pointer;
}
.pfx-color-setting .pfx-auto input[type="checkbox"]:checked, .mk-radio-group input[type="radio"]:checked { background: var(--pfx-on); border-color: var(--pfx-on); }
.pfx-color-setting .pfx-auto input[type="checkbox"]:checked::before, .mk-radio-group input[type="radio"]:checked::before {
  content: ""; position: absolute; left: 50%; top: 50%; width: 0.25em; height: 0.5em; box-sizing: border-box; border: solid var(--pfx-bg, #fff); border-width: 0 2px 2px 0; transform: translate(-50%, -62%) rotate(45deg);
}
input:checked + .mk-toggle-slider:before {
  transform: translateX(22px);
}
#pages-header li.extension-settings a {
  cursor: pointer;
}
#pictweax-layers-panel {
  display: none;
}
#pictweax-layers-panel.is-visible {
  display: block;
}
#pictweax-layers-panel.mode-floating {
  position: absolute;
  right: 10px;
  top: 100px;
  width: 250px;
  background: linear-gradient(
    101deg,
    rgb(223 30 126 / 0.52) 0%,
    rgb(191 92 75) 99%
  );
  border-radius: 15px;
  color: var(--pfx-text, #e8e8e8);
  font-family: sans-serif;
  z-index: 2;
  box-sizing: border-box;
  padding-bottom: 5px;
}
html.pfx-big #pictweax-layers-panel.mode-floating.pfx-folded { padding-bottom: 0; }
#pictweax-layers-panel.mode-floating #pictweax-layers-panel-header {
  display: flex;
  justify-content: center;
  border-radius: 10px;
  margin: 5px;
  align-items: center;
  padding: 5px 10px;
  background: var(--pfx-raised, #2a2b30);
  border-bottom: 1px solid var(--pfx-border, #3b3c42);
}
#pictweax-layers-panel.mode-floating h3 {
  color: var(--pfx-text, #e8e8e8);
  margin: 0;
  font-size: 14px;
  text-align: center;
}
#pictweax-layers-panel.mode-floating #pictweax-layers-list {
  list-style: none;
  padding: 10px;
  margin: 0;
  max-height: 70vh;
  overflow-y: auto;
}
#app-container.layers-side-mode #mk-app {
  width: 1000px;
}
#app-container.layers-side-mode #mk-right-panel {
  width: 190px;
}
#mk-right-panel-toggle {
  display: flex;
  width: 100%;
  border-bottom: 1px solid var(--pfx-border, #3b3c42);
}
#mk-right-panel-toggle button {
  flex: 1;
  color: var(--pfx-text, #e8e8e8);
  background: var(--pfx-raised, #2a2b30);
  border: none;
  padding: 8px;
  cursor: pointer;
  font-size: 12px;
}
#mk-right-panel-toggle button.active {
  background: var(--pfx-bg, #1c1d21);
  font-weight: 700;
}
#mk-right-panel.show-tools #pictweax-layers-panel {
  display: none;
}
#mk-right-panel.show-layers
  > *:not(#mk-right-panel-toggle):not(#pictweax-layers-panel) {
  display: none !important;
}
#pictweax-layers-panel.mode-side {
  width: 100%;
  height: 96%;
  background: var(--pfx-bg, #1c1d21);
}
#pictweax-layers-panel.mode-side #pictweax-layers-panel-header {
  display: none;
}
#pictweax-layers-panel.mode-side #pictweax-layers-list {
  max-height: 100%;
  overflow-y: auto;
  padding: 5px 13px 5px 5px;
  margin-right: -8px;
}
#pictweax-layers-panel.mode-bottom {
  position: static;
  width: calc(100% - 20px);
  margin: 10px;
  height: 150px;
  background: var(--pfx-bg, #1c1d21);
  border: 1px solid var(--pfx-border, #3b3c42);
  border-radius: 10px;
  box-shadow: 0 -2px 5px rgb(0 0 0 / 0.1);
}
#pictweax-layers-panel.mode-bottom #pictweax-layers-panel-header {
  display: none;
}
#pictweax-layers-panel.mode-bottom #pictweax-layers-list {
  display: flex;
  flex-direction: row;
  overflow-x: auto;
  overflow-y: hidden;
  padding: 10px;
  height: calc(100% - 20px);
  align-items: flex-start;
}
#pictweax-layers-panel.mode-bottom li {
  flex-direction: column-reverse;
  width: 110px;
  height: 100%;
  flex-shrink: 0;
  margin: 0 2px;
  justify-content: flex-end;
}
#pictweax-layers-panel.mode-bottom .layer-name-span {
  display: none;
}
#pictweax-layers-panel.mode-bottom .layer-thumbnail {
  width: 70px;
  height: 70px;
  margin-right: 0;
}
#pictweax-layers-panel.mode-bottom .layer-controls {
  margin-left: 0;
  margin-top: 5px;
  justify-content: center;
}
#pictweax-layers-list li {
  display: flex;
  align-items: center;
  padding: 5px;
  margin-bottom: 5px;
  border-radius: 5px;
  background: var(--pfx-raised, #2a2b30);
  cursor: pointer;
  border: 1px solid #fff0;
  position: relative;
  font-size: 12px;
  color: var(--pfx-text, #e8e8e8);
  overflow: hidden;
}
#pictweax-layers-list li.active {
  border-color: var(--pfx-active-border, #5fb0ee);
  background: var(--pfx-active-bg, #24384c);
}
#pictweax-layers-list .layer-thumbnail {
  width: 30px;
  height: 30px;
  margin-right: 5px;
  background: var(--pfx-hover, #3a3b42);
  border-radius: 3px;
  border: 1px solid var(--pfx-border, #3b3c42);
  object-fit: contain;
}
#pictweax-layers-list .pfx-thumb { position: relative; display: flex; flex: none; margin-right: 5px; }
#pictweax-layers-list .pfx-thumb .layer-thumbnail { margin-right: 0; }
#pictweax-layers-panel.mode-bottom .pfx-thumb { margin-right: 0; }
#pictweax-layers-list .pfx-merge-btn { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 0; border: 0; border-radius: 3px; background: none; cursor: pointer; }
#pictweax-layers-list .pfx-merge-btn svg { width: 80%; height: 80%; display: block; pointer-events: none; filter: drop-shadow(0 0 1.5px rgba(0, 0, 0, 0.9)); }
#pictweax-layers-list .pfx-merge-btn:hover svg { transform: translateY(1px); }
#pictweax-layers-panel-header { position: relative; }
#pfx-new-folder { position: absolute; left: 8px; top: 50%; transform: translateY(-50%); width: 24px; height: 24px; padding: 2px; border: 0; border-radius: 6px; background: none; color: var(--pfx-text, #e8e8e8); cursor: pointer; }
#pictweax-layers-list .pfx-folder-icon:hover { background: var(--pfx-hover, #3a3b42); }
#pfx-new-folder svg, #pictweax-layers-list .pfx-folder-icon svg { width: 100%; height: 100%; display: block; pointer-events: none; }
#pictweax-layers-list .pfx-folder-icon { flex: none; width: 30px; height: 30px; margin-right: 5px; padding: 3px; border: 0; border-radius: 3px; background: none; color: var(--pfx-text, #e8e8e8); cursor: pointer; box-sizing: border-box; }
#pictweax-layers-list li.pfx-in-folder { margin-left: 12px; }
#pictweax-layers-list li.pfx-drop-above { box-shadow: inset 0 3px 0 #426ae3; }
#pictweax-layers-list li.pfx-dragging { opacity: 0.45; }
#pictweax-layers-panel, #pictweax-layers-panel * { user-select: none; -webkit-user-select: none; }
#pictweax-layers-panel .pfx-folder-rename { user-select: text; -webkit-user-select: text; }
#pictweax-layers-panel.mode-floating #pictweax-layers-list { padding-bottom: 0; }
#pictweax-layers-panel.mode-floating #pictweax-layers-list > li:last-child { margin-bottom: 0; }
#pictweax-layers-list img { -webkit-user-drag: none; }
body.pfx-layer-dragging, body.pfx-layer-dragging * { cursor: grabbing !important; user-select: none !important; }
#pfx-drag-tag { position: fixed; z-index: 100000; pointer-events: none; max-width: 240px; padding: 7px 14px; border-radius: 8px; background: var(--pfx-raised, #2a2b30); color: var(--pfx-text, #e8e8e8); box-shadow: 0 2px 10px rgb(0 0 0 / 0.4); font: 15px sans-serif; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#pictweax-layers-list li.pfx-drop-below { box-shadow: inset 0 -3px 0 #426ae3; }
#pictweax-layers-list li.pfx-drop-into { box-shadow: inset 0 0 0 2px #426ae3; }
#pictweax-layers-list li.pfx-drop-into.pfx-drop-below { box-shadow: inset 0 0 0 2px #426ae3, inset 0 -5px 0 #426ae3; }
#pictweax-layers-list .pfx-folder-rename { flex-grow: 1; min-width: 0; padding: 2px 4px; border: 1px solid var(--pfx-border, #3b3c42); border-radius: 4px; background: var(--pfx-bg, #1e1f23); color: var(--pfx-text, #e8e8e8); font: inherit; }
#pictweax-layers-list .layer-name-span {
  flex-grow: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
#pictweax-layers-list .layer-controls {
  margin-left: auto;
  display: flex;
  gap: 3px;
}
#pictweax-layers-list .layer-control-btn {
  border: none;
  background: var(--pfx-hover, #3a3b42);
  color: var(--pfx-text, #e8e8e8);
  cursor: pointer;
  padding: 2px 5px;
  border-radius: 5px;
  font-size: 10px;
  line-height: 1.2;
}
#pictweax-layers-list .pfx-lock-btn {
  flex: none; width: 20px; height: 20px; margin: 0 2px 0 4px; padding: 0; border: 0; border-radius: 5px;
  background: var(--pfx-hover, #3a3b42); color: var(--pfx-muted, #aaa); cursor: pointer; display: flex; align-items: center; justify-content: center;
}
#pictweax-layers-list .pfx-lock-btn .pfx-lock-peek, #pictweax-layers-list .pfx-lock-btn:hover .pfx-lock-now { display: none; }
#pictweax-layers-list .pfx-lock-btn:hover .pfx-lock-peek { display: block; }
#pictweax-layers-list .pfx-lock-btn svg { width: 14px; height: 14px; display: block; pointer-events: none; }
#pictweax-layers-list .pfx-lock-btn.pfx-is-locked { color: #d6337f; }
#pictweax-layers-list li.pfx-locked { cursor: default; }
#pictweax-layers-list li.pfx-locked .layer-control-btn { opacity: 0.3; cursor: not-allowed; pointer-events: none; }
.stamp-favorite-button {
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
  margin-left: 5px;
  font-size: 1em;
  color: #000;
  transition: color 0.2s;
  text-shadow: 0 0 2px #fff;
  line-height: 1;
  position: relative;
}
#pfx-strength-wrap { position: absolute; z-index: 6; overflow: hidden; pointer-events: none; }
#pfx-motion-btn { position: absolute; z-index: 50; display: flex; align-items: center; justify-content: center; width: 40px; height: 40px; padding: 0; border: 0; border-radius: 12px; background: var(--pfx-raised, #fff); color: var(--pfx-text, #333); box-shadow: 0 0 6px 0 rgb(0 0 0 / 0.18); cursor: pointer; transform-origin: 0 0; }
#pfx-motion-btn[hidden], #pfx-motion[hidden], #pfx-motion-shade[hidden] { display: none; }
#pfx-motion-btn:hover { background: var(--pfx-hover, #eee); }
#pfx-motion-shade { position: fixed; inset: 0; z-index: 9998; background: rgb(0 0 0 / 0.45); }
#pfx-motion { position: fixed; z-index: 9999; left: 50%; top: 50%; transform: translate(calc(-50% - 110px), -50%); box-sizing: border-box; display: flex; flex-direction: column; gap: 10px; padding: 12px; background: var(--pfx-bg, #1c1d21); color: var(--pfx-text, #e8e8e8); border: 1px solid var(--pfx-border, #3b3c42); border-radius: 12px; box-shadow: 0 14px 44px rgb(0 0 0 / 0.5); font-size: 13px; }
#pfx-motion button { font: inherit; color: var(--pfx-text, #e8e8e8); background: var(--pfx-raised, #2a2b30); border: 1px solid var(--pfx-border, #3b3c42); border-radius: 8px; padding: 5px 14px; cursor: pointer; }
#pfx-motion button:hover { background: var(--pfx-hover, #34353b); }
#pfx-motion button.pfx-on { border-color: var(--pfx-accent, var(--pfx-text, #e8e8e8)); font-weight: 700; }
#pfx-motion .pfx-motion-top { position: absolute; bottom: 100%; left: 14px; right: 14px; display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; }
#pfx-motion .pfx-motion-tabs { margin-left: auto; }
#pfx-motion .pfx-motion-tabs button:not(.pfx-on) { background: color-mix(in srgb, var(--pfx-raised, #2a2b30) 72%, #000); color: var(--pfx-muted, #9a9ba1); }
#pfx-motion .pfx-motion-tabs button[hidden] { display: none; }
#pfx-motion .pfx-motion-undo, #pfx-motion .pfx-motion-tabs { display: flex; gap: 4px; }
#pfx-motion .pfx-motion-undo:empty { display: none; }
#pfx-motion .pfx-motion-top button { min-width: 36px; height: 30px; padding: 0 10px; margin-bottom: -1px; border-bottom: 0; border-radius: 8px 8px 0 0; display: flex; align-items: center; justify-content: center; }
#pfx-motion .pfx-motion-top button { box-shadow: none; }
#pfx-motion .pfx-motion-tabs button.pfx-on { background: var(--pfx-bg, #1c1d21); }
#pfx-motion .pfx-motion-head { display: flex; align-items: center; gap: 10px; }
#pfx-motion .pfx-motion-presets { display: flex; gap: 4px; }
#pfx-motion .pfx-motion-stage, #pfx-motion .pfx-motion-view { border-radius: 8px; background: repeating-conic-gradient(var(--pfx-raised, #2a2b30) 0% 25%, var(--pfx-bg, #1c1d21) 0% 50%) 50% / 16px 16px; }
#pfx-motion .pfx-motion-stage { align-self: center; overflow: hidden; border: 1px solid var(--pfx-border, #3b3c42); }
#pfx-motion .pfx-motion-side { position: absolute; left: 100%; top: 44px; display: flex; flex-direction: column; gap: 10px; padding: 12px; background: var(--pfx-bg, #1c1d21); border: 1px solid var(--pfx-border, #3b3c42); border-left: 0; border-radius: 0 12px 12px 0; box-shadow: 10px 14px 34px rgb(0 0 0 / 0.4); }
#pfx-motion .pfx-motion-view { display: block; border: 1px solid var(--pfx-border, #3b3c42); }
#pfx-motion .pfx-motion-speed { display: flex; align-items: center; gap: 8px; }
#pfx-motion .pfx-motion-speed .pfx-grad-label { align-self: center; }
#pfx-motion .pfx-motion-foot { display: flex; align-items: center; justify-content: flex-end; gap: 6px; }
#pfx-motion .pfx-motion-apply { border-color: var(--pfx-accent, var(--pfx-text, #e8e8e8)); font-weight: 700; }
html.pfx-big #pfx-motion { font-size: 18px; transform: translate(calc(-50% - 135px), -50%); }
html.pfx-big #pfx-motion .pfx-motion-top button { height: 40px; min-width: 46px; }
html.pfx-big #pfx-motion .pfx-motion-speed .pfx-grad-label { font-size: 18px !important; line-height: 22px !important; }
#pfx-speed { position: absolute; z-index: 6; box-sizing: border-box; height: 22px; display: flex; align-items: center; gap: 8px; padding: 0 4px; color: var(--pfx-text, #e8e8e8); user-select: none; }
#pfx-speed[hidden] { display: none; }
#pfx-speed .pfx-grad-label { align-self: center; }
#pfx-speed .pfx-grad-slider { flex: 1; min-width: 0; }
html.pfx-big #pfx-speed { height: 40px; gap: 14px; }
html.pfx-big #pfx-speed .pfx-grad-label { font-size: 20px !important; line-height: 24px !important; }
html.pfx-big #pfx-speed .pfx-grad-slider { height: 26px; }
html.pfx-big #pfx-speed .pfx-grad-slider::-webkit-slider-runnable-track { height: 4px; }
html.pfx-big #pfx-speed .pfx-grad-slider::-webkit-slider-thumb { width: 24px; height: 24px; margin-top: -10px; border-width: 3px; }
html.pfx-big #pfx-speed .pfx-grad-slider::-moz-range-track { height: 4px; }
html.pfx-big #pfx-speed .pfx-grad-slider::-moz-range-thumb { width: 18px; height: 18px; border-width: 3px; }
#pfx-strength-wrap.pfx-show { pointer-events: auto; }
#pfx-strength {
  position: absolute; left: 0; right: 0; bottom: 0; height: 22px; box-sizing: border-box; display: flex; align-items: center; gap: 8px; padding: 0 12px;
  background: var(--pfx-bg, #1c1d21); color: var(--pfx-text, #e8e8e8); border: 1px solid var(--pfx-border, #3b3c42); border-bottom: 0; border-radius: 10px 10px 0 0;
  transform: translateY(100%); transition: transform 0.22s ease-out;
}
#pfx-strength-wrap.pfx-show #pfx-strength { transform: translateY(0); }
#pfx-strength .pfx-grad-label { align-self: center; }
#pfx-strength .pfx-grad-slider { flex: 1; }
#pfx-strength .pfx-stack { flex: none; width: 17px; height: 17px; margin: 0; padding: 0; border: 1px solid var(--pfx-border, #3b3c42); border-radius: 5px; background: var(--pfx-raised, #2a2b30); color: var(--pfx-text, #e8e8e8); font: 700 14px/1 sans-serif; display: flex; align-items: center; justify-content: center; cursor: pointer; }
#pfx-strength .pfx-stack:disabled { opacity: 0.5; cursor: progress; }
#pfx-strength.pfx-choosing { justify-content: center; }
#pfx-strength.pfx-choosing :is(.pfx-grad-slider, .pfx-stack) { display: none; }
#mk-stroke-color-input { width: 44px !important; height: 24px !important; padding: 0 !important; flex: none !important; margin: 0 auto !important; display: block; cursor: pointer; }
.sp-container .pfx-shadow-hex { clear: both; position: relative; z-index: 1; display: flex; align-items: center; gap: 7px; color: var(--pfx-text, #333); font: 16px sans-serif; }
.sp-container .pfx-shadow-hex .pfx-shadow-pick { flex: none; width: 18px; height: 25px; padding: 0; border: 0; border-radius: 0; background: var(--pfx-text, #333); cursor: pointer; }
.sp-container .pfx-shadow-hex input { flex: 1; min-width: 0; width: 70px; height: 25px; box-sizing: border-box; padding: 0 7px; border: 1px solid var(--pfx-border, #ccc); border-radius: 6px; background: var(--pfx-raised, #f6f6f6); color: var(--pfx-text, #333); font: 15px monospace; letter-spacing: 1px; text-transform: uppercase; }
body.pfx-picking .upper-canvas { cursor: crosshair !important; }
#pfx-snap-rotate { position: absolute; z-index: 2; display: flex; align-items: center; gap: 7px; margin: 0; white-space: nowrap; color: var(--pfx-text, inherit); font-size: 13px; cursor: pointer; user-select: none; }
#pfx-snap-rotate .pfx-mini-toggle { width: 26px; height: 14px; flex: none; }
#pfx-snap-rotate .pfx-mini-toggle .mk-toggle-slider { border-radius: 14px; }
#pfx-snap-rotate .pfx-mini-toggle .mk-toggle-slider:before { width: 10px; height: 10px; left: 2px; bottom: 2px; }
#pfx-snap-rotate .pfx-mini-toggle input:checked + .mk-toggle-slider:before { transform: translateX(12px); }
body.pfx-picking .pfx-shadow-pick { background: var(--pfx-used, #FFD700); }
.sp-container .pfx-shadow-hex .pfx-shadow-pick:hover { opacity: 0.75; }
html.pfx-big #pfx-strength { height: 40px; gap: 14px; padding: 0 18px; border-radius: 14px 14px 0 0; }
html.pfx-big #pfx-strength .pfx-grad-label { font-size: 20px !important; line-height: 24px !important; }
html.pfx-big #pfx-strength .pfx-grad-slider { height: 26px; }
html.pfx-big #pfx-strength .pfx-stack { width: 28px; height: 28px; border-radius: 8px; font-size: 22px; }
html.pfx-big #pfx-strength .pfx-grad-slider::-webkit-slider-runnable-track { height: 4px; }
html.pfx-big #pfx-strength .pfx-grad-slider::-webkit-slider-thumb { width: 24px; height: 24px; margin-top: -10px; border-width: 3px; }
html.pfx-big #pfx-strength .pfx-grad-slider::-moz-range-track { height: 4px; }
html.pfx-big #pfx-strength .pfx-grad-slider::-moz-range-thumb { width: 18px; height: 18px; border-width: 3px; }
html.pfx-big #pictweax-fav-tab { width: 40px; height: 130px; border-radius: 16px 0 0 16px; gap: 10px; }
html.pfx-big #pictweax-fav-tab .pfx-star { font-size: 28px; }
html.pfx-big #pictweax-fav-tab .pfx-arrow { font-size: 34px; }
html.pfx-big #pictweax-fav-tab.open { visibility: hidden; pointer-events: none; }
html.pfx-big #pictweax-layers-panel.mode-floating { zoom: 1.4; top: var(--pfx-layers-top, 100px); z-index: 7; }
html.pfx-big #menu-header { z-index: 1000 !important; }
html.pfx-big #pictweax-layers-panel.mode-floating #pictweax-layers-panel-header { position: relative; cursor: pointer; }
html.pfx-big #pictweax-layers-panel.mode-floating.pfx-folded #pictweax-layers-list { display: none; }
#pfx-layers-fold { display: none; }
html.pfx-big #pictweax-layers-panel.mode-floating #pfx-layers-fold { display: block; position: absolute; right: 10px; top: 50%; transform: translateY(-50%); margin: 0; padding: 2px 4px; border: 0; background: none; color: var(--pfx-text, #e8e8e8); font-size: 12px; line-height: 1; cursor: pointer; }
html.pfx-big #pictweax-layers-panel.mode-floating #pictweax-layers-list { max-height: 50vh; }
html.pfx-big #pfx-eye-btn { width: 42px; height: 42px; border-radius: 12px; }
html.pfx-big #pfx-eye-btn svg { width: 26px; height: 26px; }
html.pfx-big #pfx-eye-btn.pfx-inline { width: 31px; height: 31px; border-radius: 8px; }
html.pfx-big #pfx-eye-btn.pfx-inline svg { width: 20px; height: 20px; }
#pfx-eye-btn {
  position: absolute; z-index: 20; width: 30px; height: 30px; box-sizing: border-box;
  margin: 0; padding: 0; border: 2px solid #ff4fa3; border-radius: 9px;
  background: var(--pfx-bg, #1c1d21); color: #ff8cc6; cursor: pointer; display: none;
  align-items: center; justify-content: center; box-shadow: 0 2px 8px rgb(0 0 0 / 0.45);
  transition: background 0.12s, border-color 0.12s;
}
#pfx-eye-btn.pfx-show { display: flex; }
#pfx-eye-btn:hover { background: var(--pfx-raised, #2a2b30); border-color: #ff7dbd; }
#pfx-eye-btn svg { width: 18px; height: 18px; display: block; pointer-events: none; }
#pfx-eye-btn.pfx-is-hidden svg { visibility: hidden; }
#pfx-eye-btn.pfx-is-hidden { border-color: rgb(255 79 163 / 0.65); }
#pfx-eye-btn.pfx-inline { width: 22px; height: 22px; border-radius: 6px; }
#pfx-eye-btn.pfx-inline svg { width: 14px; height: 14px; }
#pictweax-layers-list li.pfx-hidden-layer .layer-thumbnail,
#pictweax-layers-list li.pfx-hidden-layer .layer-name-span { opacity: 0.4; }
#pictweax-layers-list li.pfx-hidden-layer .layer-name-span { font-style: italic; }
#pictweax-layers-list li.pfx-eye-room { padding-left: 32px; }
#pictweax-layers-list::-webkit-scrollbar {
  width: 8px;
}
#pictweax-layers-list { scrollbar-width: thin; scrollbar-color: #fff0 #fff0; }
#pfx-layers-bar { display: none; position: absolute; z-index: 3; width: 10px; box-sizing: border-box; padding: 2px; opacity: 0; transition: opacity 0.12s; touch-action: none; }
#pfx-layers-bar .pfx-thumb { width: 100%; border-radius: 3px; background: color-mix(in srgb, var(--pfx-text, #e8e8e8) 22%, var(--pfx-bg, #1c1d21)); cursor: grab; }
#pfx-layers-bar.pfx-drag .pfx-thumb { cursor: grabbing; }
#pictweax-layers-list:is(:hover, .pfx-scrolling) { scrollbar-color: color-mix(in srgb, var(--pfx-text, #e8e8e8) 22%, var(--pfx-bg, #1c1d21)) #fff0; }
#pictweax-layers-list:is(:hover, .pfx-scrolling)::-webkit-scrollbar-thumb { background-color: color-mix(in srgb, var(--pfx-text, #e8e8e8) 22%, var(--pfx-bg, #1c1d21)); }
html.pfx-site { scrollbar-color: #fff0 #fff0; }
html.pfx-site:is(.pfx-scrolling, .pfx-bar-near) { scrollbar-color: color-mix(in srgb, var(--pfx-text, #e8e8e8) 22%, var(--pfx-bg, #1c1d21)) #fff0; }
html.pfx-site body * { scrollbar-color: #fff0 #fff0; }
html.pfx-site body *:is(:hover, .pfx-scrolling) { scrollbar-color: color-mix(in srgb, var(--pfx-text, #e8e8e8) 22%, var(--pfx-bg, #1c1d21)) #fff0; }
html.pfx-big #pictweax-layers-list { scrollbar-width: none; }
html.pfx-big #pictweax-layers-panel #pictweax-layers-list { padding-right: 14px; }
html.pfx-big #pictweax-layers-list::-webkit-scrollbar { display: none; }
html.pfx-big #pictweax-layers-panel:not(.mode-floating) { position: relative; }
html.pfx-big #pfx-layers-bar.pfx-need { display: block; }
html.pfx-big #pictweax-layers-list:is(:hover, .pfx-scrolling) + #pfx-layers-bar, html.pfx-big #pfx-layers-bar:is(:hover, .pfx-drag) { opacity: 1; }
#pictweax-layers-list::-webkit-scrollbar-track {
  background: #fff0;
}
#pictweax-layers-list::-webkit-scrollbar-thumb {
  background-color: #fff0;
  border-radius: 4px;
  border: 2px solid #fff0;
}
li#mk-outline-panel-button div {
  background-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="800px" height="800px" viewBox="0 4 48 48"><title>line-thickness</title><g id="Layer_2" data-name="Layer 2"><g id="invisible_box" data-name="invisible box"><rect width="48" height="48" fill="none"/></g><g id="icons_Q2" data-name="icons Q2"><rect x="4" y="40" width="40" height="2" rx="1" ry="1"/><rect x="4" y="31" width="40" height="4" rx="1" ry="1"/><rect x="4" y="20" width="40" height="6" rx="1" ry="1"/><rect x="4" y="7" width="40" height="8" rx="1" ry="1"/></g></g></svg>');
}
li#mk-skewer-button div {
  background-image: url(data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHhtbG5zOnhsaW5rPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5L3hsaW5rIiB2ZXJzaW9uPSIxLjEiIGlkPSJpY29ucyIgdmlld0JveD0iMCAyIDMyIDMyIiB4bWw6c3BhY2U9InByZXNlcnZlIj48c3R5bGUgdHlwZT0idGV4dC9jc3MiPi5zdDB7ZmlsbDpub25lO3N0cm9rZTojMDAwMDAwO3N0cm9rZS13aWR0aDoyO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtbWl0ZXJsaW1pdDoxMDt9LnN0MXtmaWxsOm5vbmU7c3Ryb2tlOiMwMDAwMDA7c3Ryb2tlLXdpZHRoOjI7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO30uc3Qye2ZpbGw6bm9uZTtzdHJva2U6IzAwMDAwMDtzdHJva2Utd2lkdGg6MjtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheTo2LDY7fS5zdDN7ZmlsbDpub25lO3N0cm9rZTojMDAwMDAwO3N0cm9rZS13aWR0aDoyO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjQsNDt9LnN0NHtmaWxsOm5vbmU7c3Ryb2tlOiMwMDAwMDA7c3Ryb2tlLXdpZHRoOjI7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7fS5zdDV7ZmlsbDpub25lO3N0cm9rZTojMDAwMDAwO3N0cm9rZS13aWR0aDoyO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6My4xMDgxLDMuMTA4MTt9LnN0NntmaWxsOm5vbmU7c3Ryb2tlOiMwMDAwMDA7c3Ryb2tlLXdpZHRoOjI7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1taXRlcmxpbWl0OjEwO3N0cm9rZS1kYXNoYXJyYXk6NCwzfTwvc3R5bGU+PHJlY3QgeD0iMyIgeT0iMTUiIGNsYXNzPSJzdDAiIHdpZHRoPSIxNCIgaGVpZ2h0PSIxNCIvPjxnPjxnPjxwb2x5bGluZSBjbGFzcz0ic3QxIiBwb2ludHM9IjMsNyAzLDMgNywzICIvPjxsaW5lIGNsYXNzPSJzdDIiIHgxPSIxMyIgeTE9IjMiIHgyPSIyMiIgeTI9IjMiLz48cG9seWxpbmUgY2xhc3M9InN0MSIgcG9pbnRzPSIyNSwzIDI5LDMgMjksNyAiLz48bGluZSBjbGFzcz0ic3QyIiB4MT0iMjkiIHkxPSIxMyIgeDI9IjI5IiB5Mj0iMjIiLz48cG9seWxpbmUgY2xhc3M9InN0MSIgcG9pbnRzPSIyOSwyNSAyOSwyOSAyNSwyOSAiLz48L2c+PC9nPjxjaXJjbGUgY2xhc3M9InN0MCIgY3g9IjciIGN5PSIxOSIgcj0iMSIvPjxwb2x5bGluZSBjbGFzcz0ic3QwIiBwb2ludHM9IjMsMjYgMTAsMjIgMTQsMjUgMTcsMjMgIi8+PHBvbHlsaW5lIGNsYXNzPSJzdDAiIHBvaW50cz0iMjAsNyAyNSw3IDI1LDEyICIvPjxsaW5lIGNsYXNzPSJzdDAiIHgxPSIxOSIgeTE9IjEzIiB4Mj0iMjUiIHkyPSI3Ii8+PC9zdmc+);
}
li#mk-alpha-clip-button div {
  background-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w2.org/1999/xlink" height="20px" width="20px" version="1.1" id="_x32_" viewBox="-64 4 550 550" xml:space="preserve"><path class="st0" d="M143.155,241.403c-5.379,0.154-11.094-0.285-14.076-2.271c-2.983-1.979-6.578-7.847-10.202-12.571 c-28.96-22.075-47.036-31.308-74.281-20.702c-33.079,12.87-49.447,50.13-36.57,83.201c12.877,34.079,50.122,49.454,83.201,36.577 c16.354-6.369,28.612-18.703,35.281-33.546c1.122-2.508,1.742-3.916,3.644-5.783c1.909-1.868,5.79-3.053,8.899-3.694 c18.257-3.77,33.594-3.902,46.429-1.958l2.258-6.104c0.725-2.028,5.15-14.473,11.686-32.785 C184.268,241.919,162.443,240.846,143.155,241.403z M80.511,298.125c-17.874,6.954-38.012-1.895-44.974-19.776 c-6.954-17.88,1.896-38.012,19.769-44.973c17.881-6.968,38.012,1.889,44.981,19.762C107.241,271.018,98.391,291.157,80.511,298.125 z"/><path class="st0" d="M507.47,169.171c-3.777-9.714-15.386-10.788-44.151-3.31c-15.581,4.049-87.598,25.706-150.424,44.73 c-6.195,32.221-11.79,61.139-15.066,78.03c63.886-30.674,161.908-77.884,179.342-87.145 C503.429,187.525,511.261,178.884,507.47,169.171z"/><path class="st0" d="M303.649,392.949c-5.073-3.114-11.282-6.076-13.568-8.836c-2.278-2.767-3.31-8.404-3.714-13.77 c-1.993-26.298-7.526-57.056-6.836-69.473c0,0,44.179-227.416,48.618-256.808c4.438-29.4,2.16-40.827-7.888-43.58 c-10.055-2.745-17.832,5.938-28.974,33.497c-11.135,27.567-88.824,245.812-88.824,245.812s51.175,20.298,43.336,98.929 c-0.314,3.15-1.087,7.136-2.746,9.226c-1.658,2.098-2.989,2.857-5.365,4.237c-14.069,8.167-25.058,21.651-29.685,38.583 c-9.365,34.235,10.801,69.578,45.029,78.944c34.242,9.358,69.585-10.808,78.943-45.043 C339.688,436.466,327.368,407.513,303.649,392.949z M243.749,280.28c-6.481-1.77-10.299-8.452-8.522-14.933 c1.77-6.48,8.452-10.299,14.933-8.529c6.481,1.777,10.292,8.466,8.522,14.94C256.912,278.238,250.223,282.049,243.749,280.28z M303.495,456.876c-5.059,18.507-24.166,29.406-42.674,24.347c-18.508-5.059-29.406-24.166-24.347-42.674 c5.059-18.508,24.173-29.406,42.674-24.34C297.656,419.262,308.554,438.375,303.495,456.876z"/></svg>');
}
li#mk-image-mask-button div {
  background-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs><clipPath id="m"><rect x="6" y="6" width="20" height="20"/></clipPath></defs><path clip-path="url(%23m)" stroke="black" stroke-width="2" d="M0 14L14 0M0 22L22 0M0 30L30 0M6 32L32 6M14 32L32 14M22 32L32 22"/><rect x="6" y="6" width="20" height="20" rx="1.5" fill="none" stroke="black" stroke-width="2.4"/></svg>');
}
li#mk-blend-panel-button div {
  background-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" xmlns:svg="http://www.w3.org/2000/svg" fill="%23000000" width="589.99023" height="589.99023" viewBox="0 0 23.599609 23.599609" id="icon" version="1.1"><path style="fill:%23646464;fill-opacity:1;stroke:none;stroke-width:0.784312;stroke-dasharray:none;stroke-opacity:1" d="M 14.685355,7.577742 C 13.56656,7.579234 12.454651,7.876234 11.462086,8.3868504 9.7223956,9.2835004 8.3851136,10.91903 7.851874,12.802244 7.6303344,13.55662 7.5445876,14.347306 7.588072,15.131905 c 0.019374,0.259958 0.00687,0.530201 0.084378,0.780932 0.085552,0.07599 0.2246324,0.04658 0.3308996,0.07253 1.2980184,0.138722 2.6344254,-0.0658 3.8194694,-0.618703 1.771706,-0.807641 3.185213,-2.362599 3.810997,-4.207426 0.385053,-1.110107 0.484479,-2.3118132 0.31345,-3.4729656 -0.0787,-0.077327 -0.225731,-0.040429 -0.331764,-0.071193 -0.308583,-0.0347 -0.61993,-0.038624 -0.930147,-0.037339 z" id="path7"/><path style="baseline-shift:baseline;display:inline;overflow:visible;opacity:1;vector-effect:none;enable-background:accumulate;stop-color:%23000000;stop-opacity:1" d="M 8.8007813,0 C 3.9501512,0 0,3.9501512 0,8.8007813 c 0,4.8506297 3.9501512,8.7988277 8.8007813,8.7988277 4.8506297,0 8.7988277,-3.948198 8.7988277,-8.7988277 C 17.599609,3.9501512 13.651411,0 8.8007813,0 Z m 0,1.5996094 C 12.786707,1.5996094 16,4.8148554 16,8.8007813 16,12.786707 12.786707,16 8.8007813,16 4.8148554,16 1.5996094,12.786707 1.5996094,8.8007813 c 0,-3.9859259 3.215246,-7.2011719 7.2011719,-7.2011719 z" id="path2"/><path style="baseline-shift:baseline;display:inline;overflow:visible;opacity:1;vector-effect:none;enable-background:accumulate;stop-color:%23000000;stop-opacity:1" d="M 14.800781,6 C 9.9501512,6 6,9.9501512 6,14.800781 c 0,4.85063 3.9501512,8.798828 8.800781,8.798828 4.85063,0 8.798828,-3.948198 8.798828,-8.798828 C 23.599609,9.9501512 19.651411,6 14.800781,6 Z m 0,1.5996094 C 18.786707,7.5996094 22,10.814855 22,14.800781 22,18.786707 18.786707,22 14.800781,22 10.814855,22 7.5996094,18.786707 7.5996094,14.800781 c 0,-3.985926 3.2152456,-7.2011716 7.2011716,-7.2011716 z" id="path2-5"/></svg>');
}
li#mk-quick-save-button div {
  background-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" fill="%23000000" width="800px" height="800px" viewBox="0.5 3 15 13" class="cf-icon-svg"><path d="M13.014 3.638v11.133a.476.476 0 0 1-.475.475H3.214a1.342 1.342 0 0 1-.813-.333L1.325 13.86a1.301 1.301 0 0 1-.34-.808V3.638a.476.476 0 0 1 .476-.475H12.54a.476.476 0 0 1 .474.475zm-2.208.954a.476.476 0 0 0-.475-.475H3.67a.476.476 0 0 0-.475.475v3.212a.476.476 0 0 0 .475.475h6.66a.476.476 0 0 0 .476-.475zm-.5 5.883a.477.477 0 0 0-.475-.476H4.16a.477.477 0 0 0-.475.476v3.442a.476.476 0 0 0 .475.475h5.67a.476.476 0 0 0 .475-.475zm-4.356.635H4.74v2.2h1.21z"/></svg>');
}
li#mk-back-to-front-button div, li#mk-back-to-extension-button div {
  background-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="800px" height="800px" viewBox="0 0 24 24" fill="none"><path d="M5 12H19M19 12L13 6M19 12L13 18" stroke="%23000000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>');
}
li#mk-filters-panel-button div, li#mk-blur-panel-button div {
  background-image: url('data:image/svg+xml,<svg xmlns:xlink="http://www.w3.org/1999/xlink" xmlns="http://www.w3.org/2000/svg" xmlns:svg="http://www.w3.org/2000/svg" width="115.62994mm" height="100mm" viewBox="-15 18 152.62994 63" version="1.1" id="svg1"><defs id="defs1"><linearGradient id="linearGradient1"><stop style="stop-color:%23ffffff;stop-opacity:1;" offset="0.68597561" id="stop1"></stop><stop style="stop-color:%23000000;stop-opacity:0;" offset="1.853659" id="stop3"></stop></linearGradient><radialGradient xlink:href="%23linearGradient1" id="radialGradient2" cx="92.444855" cy="67.939331" fx="92.444855" fy="67.939331" r="51.322914" gradientUnits="userSpaceOnUse" gradientTransform="translate(-11.647059,-19.654412)"></radialGradient></defs><g id="layer1" transform="translate(-2.1678545,1.7150841)"><circle style="fill:%23ffffff;fill-opacity:1;stroke:%23000000;stroke-width:5;stroke-dasharray:none;stroke-opacity:1" id="path1" cx="43.636803" cy="46.812984" r="38.968948"></circle><circle style="fill:url(%23radialGradient2);stroke:none;stroke-width:2.046;stroke-dasharray:none" id="path1-8" cx="80.797806" cy="48.284916" r="50"></circle></g></svg>');
}
#mk-layer-panel-button div {
  background-image: url(data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9ImN1cnJlbnRDb2xvciIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIGNsYXNzPSJmZWF0aGVyIGZlYXRoZXItbGF5ZXJzIj48cG9seWdvbiBwb2ludHM9IjEyIDIgMiA3IDEyIDEyIDIyIDcgMTIgMiI+PC9wb2x5Z29uPjxwb2x5bGluZSBwb2ludHM9IjIgMTcgMTIgMjIgMjIgMTciPjwvcG9seWxpbmU+PHBvbHlsaW5lIHBvaW50cz0iMiAxMiAxMiAxNyAyMiAxMiI+PC9wb2x5bGluZT48L3N2Zz4=);
}
li#mk-paginate-extension-button div {
  background-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" xmlns:svg="http://www.w3.org/2000/svg" width="110mm" height="102.000002mm" viewBox="0 -40 110 102.000002" version="1.1" id="svg1"><defs id="defs1"></defs><g id="layer1"><circle style="fill:%23000000;stroke:none;stroke-width:28.0412;stroke-dasharray:none" id="path1" cx="15" cy="15" r="15"></circle><circle style="fill:%23000000;stroke:none;stroke-width:28.0412;stroke-dasharray:none" id="path1-1" cx="55" cy="15" r="15"></circle><circle style="fill:%23000000;stroke:none;stroke-width:28.0412;stroke-dasharray:none" id="path1-1-2" cx="95" cy="15" r="15"></circle></g></svg>');
}
li#mk-duotone-panel-button div { background-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" xmlns:svg="http://www.w3.org/2000/svg" width="82.937897mm" height="82.937904mm" viewBox="0 0 82.937897 82.937904" version="1.1" id="svg1"><defs id="defs1"/><g id="layer1" transform="translate(-0.71197128,-0.9763909)"><circle style="fill:%23ffffff;fill-opacity:1;stroke:%23000000;stroke-width:5;stroke-dasharray:none;stroke-opacity:1" id="path1" cx="42.18092" cy="42.445339" r="38.968948"/><path id="path1-1" style="fill:%23000000;fill-opacity:1;stroke:none;stroke-width:5;stroke-dasharray:none;stroke-opacity:1" d="M 42.180682,3.476 A 38.968948,38.968948 0 0 0 3.212,42.445197 38.968948,38.968948 0 0 0 3.395451,46.223778 H 80.965914 A 38.968948,38.968948 0 0 0 81.149874,42.445197 38.968948,38.968948 0 0 0 42.180682,3.476 Z"/></g></svg>'); }
li#mk-image-panel-button div { background-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="%23000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.6 18.5h4.8M10.3 21h3.4"/><path d="M9.6 16.4C9.6 14.6 6 12.6 6 8.8a6 6 0 0 1 12 0c0 3.8-3.6 5.8-3.6 7.6z"/><path d="M10 16.3V11.2M14 16.3V11.2" stroke-width="1"/><path d="M10.00 11.20 9.95 11.20 9.90 11.19 9.84 11.18 9.79 11.16 9.74 11.14 9.70 11.12 9.65 11.09 9.61 11.06 9.56 11.02 9.52 10.98 9.49 10.94 9.45 10.89 9.42 10.84 9.39 10.78 9.37 10.73 9.35 10.67 9.33 10.60 9.32 10.54 9.31 10.47 9.31 10.41 9.31 10.34 9.31 10.27 9.32 10.19 9.33 10.12 9.35 10.05 9.37 9.98 9.40 9.91 9.43 9.83 9.47 9.76 9.51 9.69 9.55 9.63 9.60 9.56 9.65 9.50 9.71 9.43 9.77 9.37 9.83 9.32 9.90 9.26 9.97 9.21 10.05 9.16 10.12 9.12 10.20 9.08 10.29 9.04 10.37 9.01 10.46 8.98 10.54 8.96 10.63 8.94 10.72 8.92 10.82 8.91 10.91 8.90 11.00 8.90 11.09 8.90 11.18 8.91 11.28 8.92 11.37 8.94 11.46 8.96 11.54 8.98 11.63 9.01 11.71 9.04 11.80 9.08 11.88 9.12 11.95 9.16 12.03 9.21 12.10 9.26 12.17 9.32 12.23 9.37 12.29 9.43 12.35 9.50 12.40 9.56 12.45 9.63 12.49 9.69 12.53 9.76 12.57 9.83 12.60 9.91 12.63 9.98 12.65 10.05 12.67 10.12 12.68 10.19 12.69 10.27 12.69 10.34 12.69 10.41 12.69 10.47 12.68 10.54 12.67 10.60 12.65 10.67 12.63 10.73 12.61 10.78 12.58 10.84 12.55 10.89 12.51 10.94 12.48 10.98 12.44 11.02 12.39 11.06 12.35 11.09 12.30 11.12 12.26 11.14 12.21 11.16 12.16 11.18 12.10 11.19 12.05 11.20 12.00 11.20 11.95 11.20 11.90 11.19 11.84 11.18 11.79 11.16 11.74 11.14 11.70 11.12 11.65 11.09 11.61 11.06 11.56 11.02 11.52 10.98 11.49 10.94 11.45 10.89 11.42 10.84 11.39 10.78 11.37 10.73 11.35 10.67 11.33 10.60 11.32 10.54 11.31 10.47 11.31 10.41 11.31 10.34 11.31 10.27 11.32 10.19 11.33 10.12 11.35 10.05 11.37 9.98 11.40 9.91 11.43 9.83 11.47 9.76 11.51 9.69 11.55 9.63 11.60 9.56 11.65 9.50 11.71 9.43 11.77 9.37 11.83 9.32 11.90 9.26 11.97 9.21 12.05 9.16 12.12 9.12 12.20 9.08 12.29 9.04 12.37 9.01 12.46 8.98 12.54 8.96 12.63 8.94 12.72 8.92 12.82 8.91 12.91 8.90 13.00 8.90 13.09 8.90 13.18 8.91 13.28 8.92 13.37 8.94 13.46 8.96 13.54 8.98 13.63 9.01 13.71 9.04 13.80 9.08 13.88 9.12 13.95 9.16 14.03 9.21 14.10 9.26 14.17 9.32 14.23 9.37 14.29 9.43 14.35 9.50 14.40 9.56 14.45 9.63 14.49 9.69 14.53 9.76 14.57 9.83 14.60 9.91 14.63 9.98 14.65 10.05 14.67 10.12 14.68 10.19 14.69 10.27 14.69 10.34 14.69 10.41 14.69 10.47 14.68 10.54 14.67 10.60 14.65 10.67 14.63 10.73 14.61 10.78 14.58 10.84 14.55 10.89 14.51 10.94 14.48 10.98 14.44 11.02 14.39 11.06 14.35 11.09 14.30 11.12 14.26 11.14 14.21 11.16 14.16 11.18 14.10 11.19 14.05 11.20 14.00 11.20" stroke-width="0.95"/></svg>'); background-size: 27px 27px; background-position: center 6px; }
li#mk-rainbow-panel-button div { background-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><defs><linearGradient id="r" x1="0" x2="1"><stop offset="0" stop-color="%23ff0000"/><stop offset=".2" stop-color="%23ff8000"/><stop offset=".4" stop-color="%23ffe000"/><stop offset=".6" stop-color="%2300c000"/><stop offset=".8" stop-color="%230080ff"/><stop offset="1" stop-color="%23a000ff"/></linearGradient></defs><circle cx="12" cy="12" r="10" fill="url(%23r)"/><circle cx="12" cy="12" r="10" fill="none" stroke="%23000" stroke-opacity=".35"/></svg>'); background-size: 30px 30px; background-position: center 5px; }
.pfx-grad-panel { color: #fff; font-family: sans-serif; }
.pfx-grad-panel .pfx-grad-row { display: flex; align-items: stretch; width: 100%; height: 100%; box-sizing: border-box; padding: 0 34px 0 2px; }
.pfx-grad-panel .pfx-grad-sec {
  flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; justify-content: center; gap: 6px;
  align-items: stretch; text-align: left !important;
  padding: 3px 10px; border-left: 1px solid rgb(255 255 255 / 0.12); box-sizing: border-box;
}
.pfx-grad-panel .pfx-grad-sec:first-child { border-left: none !important; }
.pfx-grad-panel .pfx-grad-sec { box-shadow: none !important; }
.pfx-grad-panel .pfx-grad-title { flex: 0 0 auto; padding-left: 8px; padding-right: 8px; }
#mk-rainbow-edit-panel .pfx-grad-sec { padding-left: 8px; padding-right: 8px; }
.pfx-grad-panel .pfx-grad-title .pfx-grad-colors { flex-direction: column; gap: 4px; }
#mk-rainbow-edit-panel .pfx-grad-title { flex-direction: row; align-items: center; gap: 4px; }
.pfx-grad-panel .pfx-grad-swap {
  width: 16px; height: 36px; padding: 0; border: 1px solid rgb(255 255 255 / 0.25); border-radius: 3px; background: none;
  color: #ddd; font-size: 12px !important; line-height: 34px; cursor: pointer;
}
.pfx-grad-panel .pfx-grad-swap:hover { border-color: #ff4fa3; color: #fff; }
#mk-rainbow-edit-panel.pfx-no-colors .pfx-grad-title + .pfx-grad-sec { border-left: none !important; }
#mk-rainbow-edit-panel .pfx-grad-row { position: relative; }
#mk-rainbow-edit-panel .pfx-grad-note {
  display: none; position: absolute; right: 37px; top: 0; bottom: 0; flex-direction: column; justify-content: center; align-items: center; text-align: center !important;
  font-size: 9px !important; line-height: 9px !important; color: #ffd36b; white-space: nowrap; cursor: help;
}
#mk-rainbow-edit-panel .pfx-grad-note span { font: inherit !important; line-height: inherit !important; color: inherit !important; }
#mk-rainbow-edit-panel.pfx-slow .pfx-grad-note { display: flex; }
#mk-rainbow-edit-panel.pfx-slow .pfx-grad-row { padding-right: 106px; }
body.pfx-page-blurred #pictweax-fav-drawer, body.pfx-page-blurred #pictweax-fav-tab,
body.pfx-page-blurred #pictweax-layers-panel, body.pfx-page-blurred #pfx-eye-btn, body.pfx-page-blurred #pfx-strength-wrap, body.pfx-page-blurred #pfx-speed { filter: blur(var(--pfx-page-blur, 0px)) !important; }
html.pfx-site[data-pfx~="pfx-page-bg"], html.pfx-site [data-pfx~="pfx-page-bg"] { background-color: var(--pfx-bg) !important; }
html.pfx-site [data-pfx~="pfx-search-pill"] { background-color: var(--pfx-bg) !important; border-color: var(--pfx-border) !important; }
html.pfx-site [data-pfx~="pfx-search-field"], html.pfx-site [data-pfx~="pfx-search-pill"] :is(input, select, button) { background-color: var(--pfx-bg) !important; color: var(--pfx-text) !important; border-color: var(--pfx-border) !important; }
html.pfx-site [data-pfx~="pfx-search-pill"] select { background-color: var(--pfx-raised) !important; }
html.pfx-site [data-pfx~="pfx-search-pill"] option { background-color: var(--pfx-bg); color: var(--pfx-text); }
html.pfx-site [data-pfx~="pfx-search-field"]::placeholder { color: var(--pfx-muted) !important; }
html.pfx-site [data-pfx~="pfx-box"] { background: var(--pfx-bg) !important; border-color: var(--pfx-border) !important; color: var(--pfx-text) !important; }
html.pfx-site p:is(.success, .error, .report) { background-color: var(--pfx-raised) !important; box-shadow: inset 0 0 0 1px var(--pfx-border) !important; }
html.pfx-site:is(.pfx-site-dark, .pfx-site-ink) p.success { color: color-mix(in srgb, #00b300 55%, var(--pfx-text)) !important; }
html.pfx-site:is(.pfx-site-dark, .pfx-site-ink) p.report { color: color-mix(in srgb, #2f7bff 55%, var(--pfx-text)) !important; }
html.pfx-site:is(.pfx-site-dark, .pfx-site-ink) p.error { color: color-mix(in srgb, #ff3b3b 55%, var(--pfx-text)) !important; }
html.pfx-site [data-pfx~="pfx-box-img"] { background-color: var(--pfx-bg) !important; border-color: var(--pfx-border) !important; color: var(--pfx-text) !important; }
html.pfx-site [data-pfx~="pfx-box"][data-pfx~="pfx-box-l1"] { background: var(--pfx-raised) !important; }
html.pfx-site [data-pfx~="pfx-box"][data-pfx~="pfx-box-l2"] { background: var(--pfx-hover) !important; }
html.pfx-site [data-pfx~="pfx-box-img"][data-pfx~="pfx-box-l1"] { background-color: var(--pfx-raised) !important; }
html.pfx-site [data-pfx~="pfx-box-img"][data-pfx~="pfx-box-l2"] { background-color: var(--pfx-hover) !important; }
html.pfx-site [data-pfx-stars], html.pfx-site [data-pfx-stars] * { background-image: none !important; }
html.pfx-site [data-pfx-stars] { background-color: var(--pfx-hover) !important; }
html.pfx-dyslexia body, html.pfx-dyslexia body *:not([style*="font-family"]):not([style*="font-family"] *):not(i):not([class*="fa-"]):not([class*="icon"]):not(svg):not(svg *) { font-family: "Comic Neue", cursive !important; }
html.pfx-site [data-pfx-stars="holes"] { -webkit-mask-image: linear-gradient(#000, #000), var(--pfx-stars-img); mask-image: linear-gradient(#000, #000), var(--pfx-stars-img); -webkit-mask-size: 100% 100%, var(--pfx-stars-size); mask-size: 100% 100%, var(--pfx-stars-size); -webkit-mask-repeat: no-repeat, var(--pfx-stars-repeat); mask-repeat: no-repeat, var(--pfx-stars-repeat); -webkit-mask-position: 0 0, var(--pfx-stars-pos); mask-position: 0 0, var(--pfx-stars-pos); -webkit-mask-composite: xor; mask-composite: exclude; }
html.pfx-site [data-pfx-stars="solid"] { -webkit-mask-image: var(--pfx-stars-img); mask-image: var(--pfx-stars-img); -webkit-mask-size: var(--pfx-stars-size); mask-size: var(--pfx-stars-size); -webkit-mask-repeat: var(--pfx-stars-repeat); mask-repeat: var(--pfx-stars-repeat); -webkit-mask-position: var(--pfx-stars-pos); mask-position: var(--pfx-stars-pos); }
html.pfx-site [data-pfx~="pfx-box-flat"] { box-shadow: none !important; }
html.pfx-site :is(input, select, textarea)[data-pfx~="pfx-box"] { background: var(--pfx-raised) !important; }
html.pfx-site [data-pfx~="pfx-box"]::placeholder { color: var(--pfx-muted) !important; }
html.pfx-site [data-pfx~="pfx-box-text"] { color: var(--pfx-text) !important; }
html.pfx-site [data-pfx~="pfx-search-pill"] [data-pfx~="pfx-flat"] { background-color: transparent !important; filter: var(--pfx-flat-filter) !important; }
html.pfx-site [data-pfx~="pfx-glyph-before"]::before, html.pfx-site [data-pfx~="pfx-glyph-after"]::after { color: var(--pfx-text) !important; }
html.pfx-site-dark [data-pfx~="pfx-box-icon"], html.pfx-site-dark [data-pfx~="pfx-icon-before"]::before, html.pfx-site-dark [data-pfx~="pfx-icon-after"]::after { filter: invert(1) hue-rotate(180deg) !important; }
html.pfx-site-dark .stamp-favorite-button[data-fav="0"] { color: var(--pfx-text) !important; text-shadow: none; }
.stamp-favorite-button[data-fav="1"] { text-shadow: 0 0 1px rgb(0 0 0 / 0.6), 0 0 3px color-mix(in srgb, var(--pfx-used, #FFD700) 80%, transparent) !important; }
html.pfx-site-ink :is([data-pfx~="pfx-box-icon"], [data-pfx~="pfx-box-icon-ink"]), html.pfx-site-ink :is([data-pfx~="pfx-icon-before"], [data-pfx~="pfx-icon-before-ink"])::before, html.pfx-site-ink :is([data-pfx~="pfx-icon-after"], [data-pfx~="pfx-icon-after-ink"])::after { filter: var(--pfx-ink-filter) !important; }
html.pfx-site-ink .stamp-favorite-button[data-fav="0"] { color: var(--pfx-text) !important; text-shadow: none; }
html.pfx-site .pfx-grad-panel { color: var(--pfx-text); }
html.pfx-site .pfx-grad-panel .pfx-grad-sec:not(:first-child) { border-left: 1px solid var(--pfx-border) !important; }
html.pfx-site .pfx-grad-panel :is(.pfx-grad-edit, .pfx-grad-swap) { color: var(--pfx-text); border-color: var(--pfx-border); }
html.pfx-site .pfx-grad-panel .pfx-grad-colors input { border-color: var(--pfx-border); }
html.pfx-site .pfx-grad-panel .pfx-grad-slider:not(.pfx-hue)::-webkit-slider-runnable-track { background: var(--pfx-border); }
html.pfx-site .pfx-grad-panel .pfx-grad-slider:not(.pfx-hue)::-moz-range-track { background: var(--pfx-border); }
html.pfx-site .pfx-grad-panel .pfx-grad-slider::-webkit-slider-thumb { background: var(--pfx-bg); border-color: var(--pfx-text); }
html.pfx-site .pfx-grad-panel .pfx-grad-slider::-moz-range-thumb { background: var(--pfx-bg); border-color: var(--pfx-text); }
html.pfx-site #mk-rainbow-edit-panel .pfx-grad-note { color: var(--pfx-star); }
html.pfx-ink { accent-color: var(--pfx-text); }
html.pfx-accent { accent-color: var(--pfx-accent); }
html.pfx-site input[type="range"]:not(.pfx-grad-slider)::-webkit-slider-runnable-track { background: var(--pfx-border) !important; }
html.pfx-site input[type="range"]:not(.pfx-grad-slider)::-moz-range-track { background: var(--pfx-border) !important; }
html.pfx-site input[type="range"]:not(.pfx-grad-slider)::-webkit-slider-thumb { background: var(--pfx-bg) !important; box-shadow: inset 0 0 0 2px var(--pfx-text) !important; }
html.pfx-site input[type="range"]:not(.pfx-grad-slider)::-moz-range-thumb { background: var(--pfx-bg) !important; box-shadow: inset 0 0 0 2px var(--pfx-text) !important; }
html.pfx-site input[type="range"]:is([data-pfx~="pfx-box"], [data-pfx~="pfx-box-img"]) { background: var(--pfx-border) !important; }
html.pfx-site [data-pfx~="pfx-line"] { border-color: var(--pfx-border) !important; }
html.pfx-site [data-pfx~="pfx-rule"] { background-color: var(--pfx-border) !important; }
html.pfx-site [data-pfx~="pfx-flip-bg"]:not([data-pfx-flipping]) { background-color: var(--pfx-bg) !important; transition: background-color 0.12s; }
html.pfx-site select:is([data-pfx~="pfx-box"], [data-pfx~="pfx-box-img"]) { appearance: none !important; -webkit-appearance: none !important; background-image: var(--pfx-arrows) !important; background-repeat: no-repeat !important; background-position: right 8px center !important; background-size: 8px 12px !important; padding-right: 24px !important; }
html.pfx-site [data-pfx~="pfx-hover"]:hover, html.pfx-site [data-pfx~="pfx-hover-kids"]:hover > * { background-color: var(--pfx-lift) !important; }
html.pfx-site [data-pfx~="pfx-checker"] { background-image: none !important; }
html.pfx-ink input[type="range"]:not(.pfx-hue)::-moz-range-progress { background-color: var(--pfx-text) !important; }
.pfx-grad-panel .pfx-grad-head { display: flex; align-items: center; gap: 6px; }
.pfx-grad-panel .pfx-grad-label { font-size: 11px; font-weight: 700; white-space: nowrap; align-self: flex-start; text-align: left !important; }
.pfx-grad-panel .pfx-grad-pick { cursor: pointer; }
.pfx-grad-panel .pfx-grad-label, .pfx-grad-panel .pfx-grad-label * { font-size: 11px !important; line-height: 14px !important; font-family: inherit !important; }
.pfx-grad-panel .pfx-mini-toggle { width: 26px; height: 14px; flex: none; }
.pfx-grad-panel .pfx-mini-toggle .mk-toggle-slider { border-radius: 14px; }
.pfx-grad-panel .pfx-mini-toggle .mk-toggle-slider:before { width: 10px; height: 10px; left: 2px; bottom: 2px; }
.pfx-grad-panel .pfx-mini-toggle input:checked + .mk-toggle-slider:before { transform: translateX(12px); }
.pfx-grad-panel .pfx-grad-edit {
  margin-left: auto; border: 1px solid rgb(255 255 255 / 0.25); background: none; color: #ddd; border-radius: 4px;
  font-size: 10px; padding: 0 5px; line-height: 14px; cursor: pointer; visibility: hidden;
}
.pfx-grad-panel .pfx-grad-edit.pfx-on { visibility: visible; }
.pfx-grad-panel .pfx-grad-edit:hover { border-color: #ff4fa3; color: #fff; }
.pfx-swatch, .pfx-rainbow-swatch { width: 100%; max-width: 150px; height: 5px; border-radius: 3px; opacity: 0.9; }
.pfx-rainbow-swatch { background: linear-gradient(90deg, #ff0000, #ff8000, #ffff00, #00c000, #0080ff, #4b00ff, #a000ff); }
.pfx-grad-panel .pfx-grad-colors { display: flex; gap: 4px; }
.pfx-grad-panel .pfx-grad-colors input { width: 22px; height: 16px; padding: 0; border: 1px solid rgb(255 255 255 / 0.35); border-radius: 3px; background: none; cursor: pointer; }
.pfx-grad-panel .pfx-grad-slider {
  -webkit-appearance: none; appearance: none; width: 100%; height: 14px; margin: 0; background: transparent; cursor: pointer; outline: none;
}
.pfx-grad-panel .pfx-grad-slider::-webkit-slider-runnable-track { height: 2px; background: #6b6c72; border-radius: 1px; }
.pfx-grad-panel .pfx-grad-slider::-moz-range-track { height: 2px; background: #6b6c72; border-radius: 1px; border: none; }
.pfx-grad-panel .pfx-grad-slider.pfx-hue::-webkit-slider-runnable-track { height: 2px; border-radius: 1px;
  background: linear-gradient(90deg, hsl(0,90%,55%), hsl(60,90%,55%), hsl(120,90%,55%), hsl(180,90%,55%), hsl(240,90%,55%), hsl(300,90%,55%), hsl(359,90%,55%)); }
.pfx-grad-panel .pfx-grad-slider.pfx-hue::-moz-range-track { height: 2px; border-radius: 1px;
  background: linear-gradient(90deg, hsl(0,90%,55%), hsl(60,90%,55%), hsl(120,90%,55%), hsl(180,90%,55%), hsl(240,90%,55%), hsl(300,90%,55%), hsl(359,90%,55%)); }
.pfx-grad-panel .pfx-grad-slider::-webkit-slider-thumb {
  -webkit-appearance: none; appearance: none; width: 14px; height: 14px; margin-top: -6px; border-radius: 50%;
  background: #1c1d21; border: 2px solid #e6e6e6; box-sizing: border-box;
}
.pfx-grad-panel .pfx-grad-slider.pfx-hue::-webkit-slider-thumb { margin-top: -6px; }
.pfx-grad-panel .pfx-grad-slider.pfx-hue::-moz-range-progress { background: transparent !important; height: 2px; }
.pfx-grad-panel .pfx-grad-slider::-moz-range-thumb { width: 10px; height: 10px; border-radius: 50%; background: #1c1d21; border: 2px solid #e6e6e6; }
li#mk-cm-filters-panel-button div { background-image: url('https://www.picmix.com/css/maker/effects-panel-icon.png'); background-size: 25px 25px; }
li#mk-clear-filters-button div { background-image: url('https://www.picmix.com/css/maker/eraser-tool-icon.png'); background-size: 25px 25px; }
${PicMixMakerExtension.features.blendMode.modes.map((mode, index) => `#mk-blend-panel .blend-mode-list li[data-mode="${mode}"] div { background-image: url('${PicMixMakerExtension.features.blendMode.iconURIs[index]}'); }`).join('\n')}`
		},
		settings: {
			storageKey: 'PicMixMakerExtension_Settings',
			current: {},
			defaults: {
				outline: true,
				effects: true,
				quickSave: true,
				blendMode: true,
				alphaClip: true,
				skewer: true,
				useWebGL: true,
				layerEditor: true,
				csl: true,
				textEnhance: true,
				favorites: true,
				favoritesMode: 'local',
				favDrawer: true,
				favDrawerOpen: false,
				enableAutosave: false,
				autosaveIncrement: 5,
				loadAutosave: false,
				layerWindowStyle: 'floating',
				layersFolded: true,
				panelColor: 'auto',
				panelInk: 'auto',
				panelLine: 'auto',
				starColor: 'auto',
				accentColor: 'auto',
				shadowColor: null,
				snapRotate: false,
				visibility: false,
				dyslexiaFont: false,
				stillMode: false,
				oldMaker: false,
			},
			async init() {
				await this.load();
			},
			async load() {
				const saved = await localforage.getItem(this.storageKey);
				this.current = saved ? {
					...this.defaults,
					...saved
				} : {
					...this.defaults
				};
				if (this.shipThemes()) await this.save();
				return this.current;
			},
			SHIPPED_THEMES: [
				{ id: 'red-velvet', name: 'Red Velvet', colors: { panelColor: '#6d2e37', panelInk: '#eba7a9', panelLine: '#cd6386', starColor: '#e16a7c', accentColor: '#a44d63' } },
				{ id: 'blueberry', name: 'Blueberry', colors: { panelColor: '#302e43', panelInk: '#b1bea9', panelLine: '#52507c', starColor: '#76b1d6', accentColor: '#5a65a0' } },
				{ id: 'grape-soda', name: 'Grape Soda', colors: { panelColor: '#2b1840', panelInk: '#e7d4ff', panelLine: '#8a5cd6', starColor: '#ffd1f0', accentColor: '#b07cff' } }
			],
			shipThemes() {
				const given = Array.isArray(this.current.themesShipped) ? this.current.themesShipped : [];
				const fresh = this.SHIPPED_THEMES.filter(t => !given.includes(t.id));
				if (!fresh.length) return false;
				let list = this.themeList();
				fresh.forEach(t => {
					if (!list.some(x => this.sameColors(this.cleanColors(x.colors), t.colors))) list = list.concat({ name: this.themeName(t.name, list), colors: { ...t.colors } });
				});
				this.current.themes = list;
				this.current.themesShipped = given.concat(fresh.map(t => t.id));
				return true;
			},
			async save() {
				await localforage.setItem(this.storageKey, this.current);
			},
			get(key) {
				return this.current[key];
			},
			async set(key, value) {
				this.current[key] = value;
				await this.save();
				this.apply(key, value);
				if (key === 'useWebGL') {
					alert('WebGL setting will be applied on page reload');
				}
			},
			openDialog() {
				$('#mk-local-fav-count').text(PicMixMakerExtension.features.favorites.localMap.size);
				PicMixMakerExtension.features.theme.syncSetting();
				PicMixMakerExtension.settings.renderThemes();
				PicMixMakerExtension.ui.$settingsDialog.fadeIn();
			},
			closeDialog() {
				PicMixMakerExtension.features.favorites.closeRename();
				PicMixMakerExtension.ui.$settingsDialog.fadeOut();
			},
			buildDialog() {
				const $dialog = $(`<div id="mk-settings-dialog" class="mk-dialog" style="display:none;">
  <div class="mk-dialog-content">
    <h3>Settings</h3>
    <button id="mk-settings-dialog-close">&times;</button>
    <div class="mk-settings-tabs">
      <div class="mk-settings-tab active" data-tab="features">Features</div>
      <div class="mk-settings-tab" data-tab="colors">Colors</div>
      <div class="mk-settings-tab" data-tab="data">Data</div>
      <div class="mk-settings-tab" data-tab="layers">Layers</div>
      <div class="mk-settings-tab" data-tab="performance">Performance</div>
      <div class="mk-settings-tab" data-tab="accessibility">Accessibility</div>
    </div>
    <div id="mk-settings-tab-features" class="mk-settings-tab-content active">
      <div class="settings-section">
        <h4>Toggle Features</h4>${this.buildToggle('outline', 'Outline Button')}${this.buildToggle('effects', 'Filters+ Button')}${this.buildToggle('quickSave', 'Save/Load Button')}${this.buildToggle('blendMode', 'Blend Modes Button')}${this.buildToggle('alphaClip', 'Alpha Clip Button')}${this.buildToggle('skewer', 'Free Scale Button')}${this.buildToggle('layerEditor', 'Layer Editor')}${this.buildToggle('csl', 'Contrast, Saturation, Luminosity')}${this.buildToggle('textEnhance', 'Text Enhancement')}${this.buildToggle('favorites', 'Favorites')}${this.buildToggle('oldMaker', 'Straight to Old Maker')}
      </div>
    </div>
    <div id="mk-settings-tab-colors" class="mk-settings-tab-content">
      <div class="settings-section">
        <h4>Panel color</h4>
        <div class="setting-item">
          <div>
            <label for="mk-panel-color">Background</label>
          </div>
          <div class="pfx-color-setting">
            <label class="pfx-auto"><input type="checkbox" id="mk-panel-color-auto"> Auto</label>
            <input type="color" id="mk-panel-color" value="#1c1d21">
          </div>
        </div>
        <div class="setting-item">
          <div>
            <label for="mk-panel-ink">Icons &amp; text</label>
          </div>
          <div class="pfx-color-setting">
            <label class="pfx-auto"><input type="checkbox" id="mk-panel-ink-auto"> Auto</label>
            <input type="color" id="mk-panel-ink" value="#ececec">
          </div>
        </div>
        <div class="setting-item">
          <div>
            <label for="mk-panel-line">Outlines</label>
          </div>
          <div class="pfx-color-setting">
            <label class="pfx-auto"><input type="checkbox" id="mk-panel-line-auto"> Auto</label>
            <input type="color" id="mk-panel-line" value="#3b3c42">
          </div>
        </div>
        <div class="setting-item">
          <div>
            <label for="mk-star-color">Stars &amp; pencils</label>
          </div>
          <div class="pfx-color-setting">
            <label class="pfx-auto"><input type="checkbox" id="mk-star-color-auto"> Auto</label>
            <input type="color" id="mk-star-color" value="#ffd700">
          </div>
        </div>
        <div class="setting-item">
          <div>
            <label for="mk-accent-color">Buttons, bulletpoints &amp; switches</label>
          </div>
          <div class="pfx-color-setting">
            <label class="pfx-auto"><input type="checkbox" id="mk-accent-color-auto"> Auto</label>
            <input type="color" id="mk-accent-color" value="#e8a33c">
          </div>
        </div>
      </div>
      <div class="settings-section pfx-themes">
        <h4>Themes</h4>
        <div class="pfx-theme-grid"></div>
        <div class="mk-color-buttons" style="display: flex; justify-content: center;">
          <button id="mk-colors-export" class="mk-button">Export Colors</button>
          <button id="mk-colors-import" class="mk-button">Import Colors</button>
          <input type="file" id="mk-colors-import-input" accept=".json" style="display:none;" />
        </div>
      </div>
    </div>
    <div id="mk-settings-tab-data" class="mk-settings-tab-content">
      <div class="settings-section">
        <h4>Autosave</h4>
        <div class="setting-item">
          <label for="toggle-enableAutosave">Enable Autosave</label>${this.buildToggleSwitch('enableAutosave')}
        </div>
        <div class="setting-item">
          <div>
            <label for="setting-autosaveIncrement">Autosave Increment</label>
          </div>
          <div style="display: flex; align-items: center; justify-content: flex-end;">
            <input id="setting-autosaveIncrement" type="range" min="1" max="30" step="1" value="${this.get('autosaveIncrement')}" class="mk-slider" data-feature="autosaveIncrement" style="flex: 1;">
            <span id="autosave-increment-value" style="width: 40px; text-align: right;">${this.get('autosaveIncrement')}m</span>
          </div>
        </div>
        <div class="setting-item">
          <label for="toggle-loadAutosave">Load Autosave on Page Load</label>${this.buildToggleSwitch('loadAutosave')}
        </div>
      </div>
      <div class="settings-section">
        <h4>Manage Saves</h4>
        <div class="setting-item">
          <label>Clear All Quick Saves</label>
          <button id="mk-clear-saves" class="mk-button mk-button-danger">Clear</button>
        </div>
      </div>
      <div class="settings-section">
        <h4>Local favorites</h4>
        <div class="setting-item">
          <div>
            <label>Saved stickers</label>
            <small>saved stickers are stored here. clearing site data will lose all of them unless exported</small>
          </div>
          <span id="mk-local-fav-count">0</span>
        </div>
        <div class="mk-local-fav-buttons" style="display: flex; justify-content: center; gap: 10px;">
          <button id="mk-local-fav-export" class="mk-button">Export Backup</button>
          <button id="mk-local-fav-import" class="mk-button">Import (merge)</button>
          <input type="file" id="mk-local-fav-import-input" accept=".json" style="display:none;" />
          <button id="mk-local-fav-clear" class="mk-button mk-button-danger">Clear All</button>
        </div>
      </div>
      <div class="settings-section">
        <h4>Data Management</h4>
        <div id="mk-settings-data-buttons" style="display: flex; justify-content: center; gap: 10px;">
          <button id="mk-import-data" class="mk-button">Import Data</button>
          <input type="file" id="mk-import-data-input" accept=".json" style="display:none;" />
          <button id="mk-export-data" class="mk-button">Export All Data</button>
          <button id="mk-delete-data" class="mk-button mk-button-danger">Delete All Data</button>
        </div>
      </div>
    </div>
    <div id="mk-settings-tab-layers" class="mk-settings-tab-content">
      <div class="settings-section">
        <h4>Layer Window Style</h4>
        <div class="mk-radio-group" id="layer-window-style-group">
          <label>
            <input type="radio" name="layerWindowStyle" value="floating" ${this.get('layerWindowStyle')==='floating' ? 'checked' : '' }> Floating (Right) </label>
          <label>
            <input type="radio" name="layerWindowStyle" value="side" ${this.get('layerWindowStyle')==='side' ? 'checked' : '' }> Side Panel </label>
          <label>
            <input type="radio" name="layerWindowStyle" value="bottom" ${this.get('layerWindowStyle')==='bottom' ? 'checked' : '' }> Bottom Panel (Horizontal) </label>
        </div>
      </div>
    </div>
    <div id="mk-settings-tab-performance" class="mk-settings-tab-content">
      <div class="settings-section">
        <h4>Rendering</h4>
        <div class="setting-item">
          <div>
            <label for="toggle-useWebGL">Use WebGL Acceleration</label>
            <small>may improve filter performance</small>
          </div>${this.buildToggleSwitch('useWebGL')}
        </div>
      </div>
    </div>
    <div id="mk-settings-tab-accessibility" class="mk-settings-tab-content">
      <div class="settings-section">
        <h4>Display</h4>
        <div class="setting-item">
          <div>
            <label for="toggle-visibility">Visibility</label>
            <small>increase maker size for visibility</small>
          </div>${this.buildToggleSwitch('visibility')}
        </div>
        <div class="setting-item">
          <div>
            <label for="toggle-dyslexiaFont">Dyslexia Font Filtering</label>
            <small>use the Comic Neue font</small>
          </div>${this.buildToggleSwitch('dyslexiaFont')}
        </div>
        <div class="setting-item">
          <div>
            <label for="toggle-stillMode">Disable Animations</label>
            <small>stop tilts, peeks, fades & slides</small>
          </div>${this.buildToggleSwitch('stillMode')}
        </div>
      </div>
    </div>
  </div>
</div>`);
				$dialog.find('.mk-settings-tab').on('click', (e) => {
					const $tab = $(e.currentTarget);
					const tabName = $tab.data('tab');
					$dialog.find('.mk-settings-tab').removeClass('active');
					$tab.addClass('active');
					$dialog.find('.mk-settings-tab-content').removeClass('active');
					$dialog.find(`#mk-settings-tab-${tabName}`).addClass('active');
				});
				$dialog.find('#mk-settings-dialog-close').on('click', this.closeDialog);
				$dialog.find('input[type="checkbox"][data-feature]').on('change', async (e) => {
					const $target = $(e.currentTarget);
					const feature = $target.data('feature');
					const isEnabled = $target.is(':checked');
					await this.set(feature, isEnabled);
				});
				Object.entries(this.COLORS).forEach(([key, [id, part]]) => {
					$dialog.find(`#${id}-auto`).on('change', async (e) => {
						await this.set(key, e.currentTarget.checked ? 'auto' : $dialog.find(`#${id}`).val());
					});
					$dialog.find(`#${id}`).on('input', (e) => {
						this.colorNext = { [part]: e.currentTarget.value };
						if (this.colorWait) return;
						this.colorWait = setTimeout(() => {
							this.colorWait = null;
							PicMixMakerExtension.features.theme.apply(this.colorNext);
						}, 220);
					}).on('change', async (e) => {
						clearTimeout(this.colorWait);
						this.colorWait = null;
						await this.set(key, e.currentTarget.value);
					});
				});
				$dialog.find('#mk-colors-export').on('click', (e) => this.exportColors(e.currentTarget));
				$dialog.find('.pfx-theme-grid').on('click', '.pfx-theme', (e) => this.useTheme(+e.currentTarget.dataset.i))
					.on('keydown', '.pfx-theme', (e) => {
						if (e.key !== 'Enter' && e.key !== ' ') return;
						e.preventDefault();
						this.useTheme(+e.currentTarget.dataset.i);
					})
					.on('contextmenu', '.pfx-theme', (e) => {
						e.preventDefault();
						const r = e.currentTarget.getBoundingClientRect();
						this.themeMenu(+e.currentTarget.dataset.i, e.clientX || r.left + r.width / 2, e.clientY || r.bottom);
					});
				$dialog.find('#mk-colors-import').on('click', () => $dialog.find('#mk-colors-import-input').click());
				$dialog.find('#mk-colors-import-input').on('change', (e) => this.importColors(e));
				$dialog.find('#mk-local-fav-export').on('click', () => PicMixMakerExtension.features.favorites.exportLocal());
				$dialog.find('#mk-local-fav-import').on('click', () => $dialog.find('#mk-local-fav-import-input').click());
				$dialog.find('#mk-local-fav-import-input').on('change', (e) => PicMixMakerExtension.features.favorites.importLocal(e));
				$dialog.find('#mk-local-fav-clear').on('click', async () => await PicMixMakerExtension.features.favorites.clearLocal());
				$dialog.find('input[name="layerWindowStyle"]').on('change', async (e) => {
					await this.set('layerWindowStyle', $(e.currentTarget).val());
				});
				$dialog.find('#setting-autosaveIncrement').on('input', (e) => {
					$('#autosave-increment-value').text(`${$(e.currentTarget).val()}m`);
				}).on('change', async (e) => {
					await this.set('autosaveIncrement', parseInt($(e.currentTarget).val()));
				});
				$dialog.find('#mk-clear-saves').on('click', async () => {
					if (confirm('are you sure you want to clear ALL quick save slots? this action cannot be undone.')) {
						await localforage.removeItem(PicMixMakerExtension.features.quickSave.saveSlotsKey);
						alert('all save slots have been cleared.');
						if ($('#mk-quick-save-dialog').is(':visible')) {
							await PicMixMakerExtension.features.quickSave.renderSlots();
						}
					}
				});
				$dialog.find('#mk-import-data').on('click', () => $dialog.find('#mk-import-data-input').click());
				$dialog.find('#mk-import-data-input').on('change', (e) => this.importData(e));
				$dialog.find('#mk-export-data').on('click', async () => await this.exportData());
				$dialog.find('#mk-delete-data').on('click', async () => await this.deleteData());
				return $dialog;
			},
			buildToggle(feature, label) {
				return `
                    <div class="setting-item">
                        <label for="toggle-${feature}">${label}</label>
                        ${this.buildToggleSwitch(feature)}
                    </div>
                `;
			},
			buildToggleSwitch(feature) {
				return `<label class="mk-toggle-switch"><input type="checkbox" data-feature="${feature}" ${this.get(feature) ? 'checked' : ''}><span class="mk-toggle-slider"></span></label>`;
			},
			bindHotkeys() {
				$(document).on('keydown', (e) => {
					if (e.shiftKey && e.key.toUpperCase() === 'S' && !$(e.target).is('input, textarea, select')) {
						e.preventDefault();
						this.openDialog();
					}
				});
			},
			apply(feature, isEnabled) {
				const PME = PicMixMakerExtension;
				const featureMap = {
					outline: PME.ui.$outlinePanelButton,
					effects: PME.ui.$effectsPanelButton,
					quickSave: PME.ui.$quickSaveButton,
					blendMode: PME.ui.$blendPanelButton,
					alphaClip: PME.ui.$alphaClipButton.add(PME.ui.$imageMaskButton),
					skewer: PME.ui.$skewerButton,
					csl: PME.ui.$imagePanelButton
				};
				if (featureMap[feature]) {
					featureMap[feature].toggle(isEnabled);
				}
				switch (feature) {
					case 'layerEditor':
						if (!isEnabled) {
							PME.features.layerEditor.hide();
							PME.ui.$layerPanelButton.hide();
						} else {
							PME.features.layerEditor.setStyle(PME.settings.get('layerWindowStyle'));
						}
						break;
					case 'favorites':
						isEnabled ? PME.features.favorites.patch() : PME.features.favorites.unpatch();
						PME.features.favorites.updateBarInfo();
						break;
					case 'favoritesMode':
						PME.features.favorites.onModeChange();
						break;
					case 'favDrawer':
						PME.features.favorites.updateDrawer();
						break;
					case 'enableAutosave':
						PME.features.autosave.restart();
						if ($('#mk-quick-save-dialog').is(':visible')) {
							PME.features.quickSave.renderSlots();
						}
						break;
					case 'autosaveIncrement':
						PME.features.autosave.restart();
						break;
					case 'layerWindowStyle':
						PME.features.layerEditor.setStyle(isEnabled);
						break;
					case 'visibility':
						PME.ui.setBig(isEnabled);
						break;
					case 'dyslexiaFont':
						PicTweaxFont.use(isEnabled, true);
						break;
					case 'stillMode':
						PicTweaxFont.still(isEnabled, true);
						break;
					case 'oldMaker':
						PicTweaxOldMaker.set(isEnabled);
						break;
					case 'snapRotate':
						PME.features.snapRotate.set(isEnabled);
						break;
					case 'panelColor':
					case 'panelInk':
					case 'panelLine':
					case 'starColor':
					case 'accentColor':
						PME.features.theme.apply();
						break;
				}
			},
			applyAll() {
				Object.keys(this.defaults).forEach(key => {
					if (key !== 'useWebGL') {
						this.apply(key, this.get(key));
					}
				});
			},
			async importData(event) {
				const file = event.target.files[0];
				if (!file) {
					return;
				}
				const reader = new FileReader();
				reader.onload = async (e) => {
					try {
						const data = PicMixMakerExtension.utils.readExport(e.target.result);
						if (data && data.settings && data.quickSaves) {
							let confirmMessage = 'are you sure you want to import this data? this will overwrite your current settings and quick save slots. this action cannot be undone.';
							if (data.version !== PicMixMakerExtension.version) {
								confirmMessage = `WARNING: the data you are importing is from a different version of the extension (v${data.version || 'unknown'}). your current version is v${PicMixMakerExtension.version}.\n\nthis may cause unexpected issues. do you still want to proceed?\n\n` + confirmMessage;
							}
							if (confirm(confirmMessage)) {
								await localforage.setItem(this.storageKey, data.settings);
								await localforage.setItem(PicMixMakerExtension.features.quickSave.saveSlotsKey, data.quickSaves);
								if (data.autosave) {
									await localforage.setItem(PicMixMakerExtension.features.quickSave.autosaveSlotKey, data.autosave);
								} else {
									await localforage.removeItem(PicMixMakerExtension.features.quickSave.autosaveSlotKey);
								}
								if (data.localFavorites && typeof data.localFavorites === 'object') {
									const fav = PicMixMakerExtension.features.favorites;
									Object.entries(data.localFavorites).forEach(([id, rec]) => {
										if (rec && typeof rec === 'object' && !fav.localMap.has(id)) fav.localMap.set(id, rec);
									});
									if (Array.isArray(data.localFolders)) {
										fav.favFolders = fav.favFolders || [];
										data.localFolders.forEach(f => f && f.id && !fav.favFolders.some(g => g.id === f.id) && fav.favFolders.push(f));
									}
									await fav.saveLocal();
								}
								alert('data imported successfully. the page will now reload to apply the changes.');
								window.location.reload();
							}
						} else {
							alert('the selected file is not valid.');
						}
					} catch (error) {
						alert('error parsing file. please ensure it is a valid JSON file.');
						console.error("PicMix Extension Import Error:", error);
					} finally {
						event.target.value = '';
					}
				};
				reader.readAsText(file);
			},
			COLORS: {
				panelColor: ['mk-panel-color', 'bg'],
				panelInk: ['mk-panel-ink', 'ink'],
				panelLine: ['mk-panel-line', 'line'],
				starColor: ['mk-star-color', 'star'],
				accentColor: ['mk-accent-color', 'accent']
			},
			nowColors() {
				const colors = {};
				Object.keys(this.COLORS).forEach(key => {
					colors[key] = PicMixMakerExtension.features.theme.choice(key);
				});
				return colors;
			},
			cleanColors(colors) {
				if (!colors || typeof colors !== 'object') return null;
				const keys = Object.keys(this.COLORS), ok = (v) => v === 'auto' || /^#[0-9a-f]{6}$/i.test(v);
				if (!keys.some(key => ok(colors[key]))) return null;
				return Object.fromEntries(keys.map(key => [key, ok(colors[key]) ? colors[key].toLowerCase() : 'auto']));
			},
			themeList() {
				const list = Array.isArray(this.current.themes) ? this.current.themes : [];
				return list.filter(t => t && typeof t.name === 'string' && this.cleanColors(t.colors));
			},
			sameColors(a, b) {
				return Object.keys(this.COLORS).every(key => a[key] === b[key]);
			},
			themeName(name, list, skip) {
				const base = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'colors';
				const taken = (n) => list.some((t, i) => i !== skip && t.name === n);
				let out = base;
				for (let n = 2; taken(out); n++) out = `${base} (${n})`;
				return out;
			},
			async addTheme(name, colors) {
				const list = this.themeList(), base = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
				if (list.some(t => t.name === base && this.sameColors(this.cleanColors(t.colors), colors))) return;
				this.current.themes = list.concat({ name: this.themeName(base, list), colors });
				await this.save();
				this.renderThemes();
			},
			async useTheme(i) {
				const t = this.themeList()[i], colors = t && this.cleanColors(t.colors);
				if (!colors) return;
				Object.assign(this.current, colors);
				await this.save();
				PicMixMakerExtension.features.theme.apply();
				PicMixMakerExtension.features.theme.syncSetting();
			},
			renderThemes() {
				const $grid = $('#mk-settings-dialog .pfx-theme-grid');
				if (!$grid.length) return;
				const order = Object.keys(this.COLORS), theme = PicMixMakerExtension.features.theme;
				$grid.empty().append(this.themeList().map((t, i) => {
					const colors = this.cleanColors(t.colors), dark = theme.isDark(theme.parse(colors.panelColor === 'auto' ? theme.detect() : colors.panelColor) || [28, 29, 33]);
					const $sw = $('<div class="pfx-theme-sw"></div>').append(order.map(key => colors[key] === 'auto' ? $('<i class="pfx-theme-auto">auto</i>').toggleClass('pfx-dark', dark) : $('<i></i>').css('background-color', colors[key])));
					return $('<div class="pfx-theme" role="button" tabindex="0"></div>').attr({ 'data-i': i, title: t.name })
						.append($sw, $('<div class="pfx-theme-name"></div>').text(t.name));
				}));
			},
			themeMenu(i, x, y) {
				const fav = PicMixMakerExtension.features.favorites, $host = $('#mk-settings-dialog .pfx-themes');
				const tile = $host.find('.pfx-theme')[i];
				if (!tile || !this.themeList()[i]) return;
				fav.closeRename();
				const hr = $host[0].getBoundingClientRect();
				const $box = $('<div class="pfx-rename pfx-folder-menu"><button type="button" class="pfx-ren">rename</button><button type="button" class="pfx-del">delete</button></div>');
				$box.find('.pfx-ren').on('click', () => {
					fav.closeRename();
					fav.nameBox({ value: this.themeList()[i].name, need: true, anchor: tile, $host, save: (v) => this.renameTheme(i, v) });
				});
				$box.find('.pfx-del').on('click', async () => {
					fav.closeRename();
					this.current.themes = this.themeList().filter((t, j) => j !== i);
					await this.save();
					this.renderThemes();
				});
				fav.popAt($box, { left: Math.max(6, Math.min(x - hr.left, hr.width - 130)), top: y - hr.top, width: 'auto' }, $host);
			},
			async renameTheme(i, name) {
				const list = this.themeList();
				if (!list[i] || !String(name || '').trim()) return;
				list[i] = { ...list[i], name: this.themeName(name, list, i) };
				this.current.themes = list;
				await this.save();
				this.renderThemes();
			},
			exportColors(anchor) {
				PicMixMakerExtension.features.favorites.nameBox({
					value: '', ok: 'Export', need: true, anchor, $host: $('#mk-settings-dialog .pfx-themes'),
					save: (v) => {
						const name = String(v).replace(/\s+/g, ' ').trim().slice(0, 60), colors = this.nowColors();
						PicMixMakerExtension.utils.saveText(JSON.stringify({ type: 'pictweax-colors', version: 1, name, colors }, null, 2), `pictweax-colors-${name.replace(/[\\/:*?"<>|]+/g, '-')}.json`);
						this.addTheme(name, colors);
					}
				});
			},
			importColors(event) {
				const file = event.target.files[0];
				if (!file) return;
				const reader = new FileReader();
				reader.onload = async (e) => {
					try {
						const data = JSON.parse(e.target.result), colors = data && data.type === 'pictweax-colors' && this.cleanColors(data.colors);
						if (!colors) return alert('that file is not a pictweax colors file.');
						const name = typeof data.name === 'string' && data.name.trim() ? data.name : file.name.replace(/\.json$/i, '').replace(/^pictweax-colors-/i, '');
						await this.addTheme(name, colors);
					} catch (error) {
						alert('error reading file. please make sure it is a valid colors file.');
						console.error('pictweax colors import error:', error);
					} finally {
						event.target.value = '';
					}
				};
				reader.readAsText(file);
			},
			async exportData() {
				const autosaveSlot = await localforage.getItem(PicMixMakerExtension.features.quickSave.autosaveSlotKey) || null;
				const data = {
					version: PicMixMakerExtension.version,
					settings: this.current,
					quickSaves: await PicMixMakerExtension.features.quickSave.getSavedSlots(),
					autosave: autosaveSlot,
					localFavorites: Object.fromEntries(PicMixMakerExtension.features.favorites.localMap),
					localFolders: PicMixMakerExtension.features.favorites.favFolders || []
				};
				PicMixMakerExtension.utils.saveText(PicMixMakerExtension.utils.packExport(data), `picmix-extension-data-${new Date().toISOString().slice(0, 10)}.json`);
			},
			async deleteData() {
				if (confirm(`are you sure you want to delete all extension data? this includes settings, ALL quick save slots, and ALL ${PicMixMakerExtension.features.favorites.localMap.size} local favorites. this action cannot be undone.`)) {
					await localforage.removeItem(this.storageKey);
					await localforage.removeItem(PicMixMakerExtension.features.quickSave.saveSlotsKey);
					await localforage.removeItem(PicMixMakerExtension.features.quickSave.autosaveSlotKey);
					await localforage.removeItem(PicMixMakerExtension.features.favorites.localKey);
					await localforage.removeItem(PicMixMakerExtension.features.favorites.localKey + '_folders');
					alert('all data has been deleted. the page will now reload.');
					window.location.reload();
				}
			}
		},
		features: {
			cmFilters: {
				filters: [{
					name: 'ethereal',
					matrix: [0.9, -0.147, -0.427, 0, 0.5,-0.18, 0.74, -0.346, 0, 0.6, -0.167, -0.16, 0.6, 0, 0.647, 0, 0, 0, 1, 0]
                }, {
					name: 'faded',
					matrix: [0.6, 0, -0.1, 0, 0.3, 0, 0.6, 0, 0, 0.2, 0, 0, 0.6, 0, 0.2, 0, 0, 0, 1, 0]
				}, {
					name: 'crystal pepsi',
					matrix: [1, 0.2, -0.3, 0, 0.2, 0, 1, 0, 0, 0.2, -0.1, 0.1, 1, 0, 0.25, 0, 0, 0, 1, 0]
				}, {
					name: 'lisa',
					matrix: [1, 0.2, -0.7, 0, 0.2, 0.06, 1, -0.72, 0, 0.2, -0.1, 0.6, -0.4, 0, 0.24, 0, 0, 0, 1, 0]
				}, {
					name: 'vaporwave',
					matrix: [0.9, -0.1, -0.4, -0.2, 0.6, -0.4, 0.9, -0.1, 0, 0.4, 1, 0, 1, 0, 0.6, 0, 0, 0, 1, 0]
				}, {
					name: 'midnight',
					matrix: [1.2, -0.4, 0.3, 0, -0.68, -0.1, 0.5, 0.1, 0, -0.1, -0.3, -0.1, 1, 0, 0, 0, 0, 0, 1, 0]
				}, {
					name: 'port town',
					matrix: [1.42, 0, -0.479, 0, -0.1, 0, 0.95, 0, 0, 0.04, 0, 0, 0.92, 0, 0.137, 0, 0, 0, 1, 0]
				}, {
					name: 'goblin2',
					matrix: [1.28, -0.217, -0.696, 0, -0.094, -0.217, 0.883, -0.217, 0, 0.046, -0.217, -0.217, 0.703, 0, 0.143, 0, 0, 0, 1, 0]
				}, {
					name: 'cyber',
					matrix: [1, 0.2, 0, 0, 0.100, -0.1, 2, -0.2, 0, 0.1, 0, 0, 3, 0, 0.1, 0, 0, 0, 1, 0]
				},{
					name: 'mgs3',
					matrix: [0.45, 0.4, 0.15, 0.0, -0.11, 0.1, 0.7, 0.2, 0.0, -0.1, 0.1, 0.2, 0.6, 0.0, -0.14, 0.0, 0.0, 0.0, 1.0, 0.0]
                } ],
				init() {
					this.filters.forEach(f => {
						f.filter = new fabric.Image.filters.ColorMatrix({
							matrix: f.matrix
						});
						f.filter.isCmFilter = true;
					});
					$(document).on('click', '#mk-cm-filters-panel li:not(#mk-cm-upload-button)', (e) => {
						const $target = $(e.currentTarget);
						if ($target.hasClass('disabled')) return;
						const filterName = $target.data('filter-name');
						this.apply(filterName);
					});
					$('#mk-cm-filters-panel').on('click', '#mk-cm-upload-button', () => {
						$('#mk-cm-upload-input').val('').click();
					});
					$('#mk-cm-filters-panel').on('change', '#mk-cm-upload-input', (e) => {
						this.handleFileUpload(e);
					});
					this.paintIcons();
				},
				// pre-coloured thumbnails to avoid firefox rendering nonsenses
				paintIcons() {
					const im = new Image();
					im.onload = () => $('#mk-cm-filters-panel li[data-filter-name]').each((i, li) => {
						const def = this.filters.find(f => f.name === li.dataset.filterName), box = li.querySelector('.filter-icon-placeholder');
						if (!def || !box || box.dataset.pfxPainted) return;
						try {
							const c = document.createElement('canvas'), x = c.getContext('2d'), m = def.matrix, k = Math.min(80 / im.width, 80 / im.height);
							c.width = c.height = 80;
							x.drawImage(im, (80 - im.width * k) / 2, (80 - im.height * k) / 2, im.width * k, im.height * k);
							const img = x.getImageData(0, 0, 80, 80), d = img.data;
							for (let p = 0; p < d.length; p += 4) {
								const [r, g, b, a] = [d[p], d[p + 1], d[p + 2], d[p + 3]];
								for (let ch = 0; ch < 4; ch++) d[p + ch] = r * m[ch * 5] + g * m[ch * 5 + 1] + b * m[ch * 5 + 2] + a * m[ch * 5 + 3] + m[ch * 5 + 4] * 255;
							}
							x.putImageData(img, 0, 0);
							box.style.backgroundImage = `url("${c.toDataURL()}")`;
							box.style.removeProperty('filter');
							box.dataset.pfxPainted = '1';
						} catch (e) {}
					});
					im.src = 'https://www.picmix.com/css/maker/filter-icon.jpg';
				},
				handleFileUpload(event) {
					const file = event.target.files[0];
					if (!file) return;
					const reader = new FileReader();
					reader.onload = (e) => {
						try {
							let content = e.target.result.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
							const matrix = JSON.parse(content);
							if (!Array.isArray(matrix) || (matrix.length !== 20 && matrix.length !== 25) || !matrix.every(v => typeof v === 'number')) {
								throw new Error('Invalid matrix format. Must be an array of 20 or 25 numbers.');
							}
							if (matrix.length === 25) {
								matrix.splice(20, 5);
							}
							const filterName = file.name.replace(/\.[^/.]+$/, "") || `Custom ${this.filters.filter(f=>f.name.startsWith('Custom')).length + 1}`;
							this.addCustomFilter({
								name: filterName,
								matrix: matrix
							});
							alert(`Custom filter "${filterName}" added successfully.`);
						} catch (error) {
							alert('Error parsing filter file: ' + error.message);
							console.error("PicMix Extension Filter Upload Error:", error);
						}
					};
					reader.readAsText(file);
				},
				addCustomFilter(filterDef) {
					const PME = PicMixMakerExtension;
					filterDef.filter = new fabric.Image.filters.ColorMatrix({
						matrix: filterDef.matrix
					});
					filterDef.filter.isCmFilter = true;
					this.filters.push(filterDef);
					const $list = $('#mk-cm-filters-panel .cm-filters-list');
					const index = `custom-${this.filters.length}`;
					const matrix = filterDef.matrix;
					const svgFilter = `<svg xmlns="http://www.w3.org/2000/svg"><filter id="cm-filter-${index}"><feColorMatrix type="matrix" values="${matrix.join(' ')}" /></filter></svg>`;
					const filterUrl = `url('data:image/svg+xml;base64,${window.btoa(svgFilter)}#cm-filter-${index}')`;
					const $newLi = $(`<li data-filter-name="${filterDef.name}" title="${filterDef.name}"><div class="filter-icon-placeholder" style="background-image: url('https://www.picmix.com/css/maker/filter-icon.jpg'); filter: ${filterUrl};"></div></li>`);
					$('#mk-cm-upload-button').before($newLi);
					this.paintIcons();
				},
				apply(filterName) {
					const PME = PicMixMakerExtension;
					const newFilterDef = this.filters.find(f => f.name === filterName);
					const newFilter = newFilterDef ? newFilterDef.filter : null;
					PicMixMakerExtension.utils.filterEach((targetObj) => {
						if (!Array.isArray(targetObj.filters)) return false;
						const isAlreadyApplied = targetObj.filters.includes(newFilter);
						targetObj.filters = targetObj.filters.filter(f => !window.maker.containEffectFilters(f));
						if (!isAlreadyApplied && newFilter) {
							targetObj.filters.push(newFilter);
						}
					}, () => window.maker.updatePanel());
				},
				updatePanelState(firstObject) {
					const PME = PicMixMakerExtension;
					if (!PME.ui.$cmFiltersPanel) return;
					PME.ui.$cmFiltersPanel.find('li').removeClass('active');
                    const targetObj = firstObject && (PicMixMakerExtension.utils.target(firstObject));
                    if (!targetObj || !Array.isArray(targetObj.filters)) {
                        return;
                    }
					const appliedCmFilter = targetObj.filters.find(f => f.isCmFilter);
					if (appliedCmFilter) {
						const filterDef = this.filters.find(f => f.filter === appliedCmFilter);
						if (filterDef) {
							PME.ui.$cmFiltersPanel.find(`li[data-filter-name="${filterDef.name}"]`).addClass('active');
						}
					}
				}
			},
			autosave: {
				timerId: null,
				init() {
					if (PicMixMakerExtension.settings.get('enableAutosave')) {
						this.start();
					}
				},
				start() {
					this.stop();
					const interval = PicMixMakerExtension.settings.get('autosaveIncrement') * 60000;
					if (interval > 0) {
						this.timerId = setInterval(() => {
							PicMixMakerExtension.features.quickSave.autosave();
						}, interval);
					}
				},
				stop() {
					if (this.timerId) {
						clearInterval(this.timerId);
						this.timerId = null;
					}
				},
				restart() {
					this.stop();
					if (PicMixMakerExtension.settings.get('enableAutosave')) {
						this.start();
					}
				}
			},
			outline: {
				getPaddedElement(element, thickness) {
					const newCanvas = fabric.util.createCanvasElement();
					const elWidth = element.naturalWidth || element.width;
					const elHeight = element.naturalHeight || element.height;
					newCanvas.width = elWidth + thickness * 2;
					newCanvas.height = elHeight + thickness * 2;
					const ctx = newCanvas.getContext('2d');
					ctx.drawImage(element, thickness, thickness, elWidth, elHeight);
					return newCanvas;
				},
				thickness(obj) {
					const f = (obj.filters || []).find(x => x && x.type === 'OutlineFilter');
					return f ? f.thickness || 0 : 0;
				},
				shapeOf(obj) {
					const c = obj && obj.clipPath;
					return c && c.shapeIndex != null && !c.absolutePositioned && !c.__pfxMaskGroup && (c._originalElement || c._element) ? c : null;
				},
				shapeOff(obj) {
					return obj.__pfxCutFor === obj.clipPath && !!this.shapeOf(obj) && this.thickness(obj) > 0;
				},
				cut(base, clip, fw, fh) {
					const w = base.naturalWidth || base.width, h = base.naturalHeight || base.height, el = clip._originalElement || clip._element;
					const strip = fabric.util.createCanvasElement(), c = fabric.util.createCanvasElement(), x = c.getContext('2d');
					strip.width = c.width = w;
					strip.height = c.height = h;
					for (let at = 0; at < w; at += fw) strip.getContext('2d').drawImage(el, 0, 0, el.naturalWidth || el.width, el.naturalHeight || el.height, at, 0, fw, fh);
					x.drawImage(base, 0, 0);
					x.globalCompositeOperation = 'destination-in';
					x.drawImage(strip, 0, 0);
					return c;
				},
				fed(obj, base, fw, fh) {
					const clip = this.shapeOf(obj);
					obj.__pfxCutFor = clip || null;
					if (!clip) return base;
					const k = obj.__pfxCut;
					if (k && k.base === base && k.clip === clip && k.fw === fw) return k.el;
					const el = this.cut(base, clip, fw || base.naturalWidth || base.width, fh || base.naturalHeight || base.height);
					obj.__pfxCut = { base, clip, fw, el };
					return el;
				},
				reshape(obj) {
					const t = this.thickness(obj);
					if (!t) {
						obj.__pfxCutFor = null;
						return;
					}
					if (obj.type === 'sprite') return this.padSprite(obj, true);
					const center = obj.getCenterPoint(), base = obj._outlineBase || this.trim(obj._originalElement || obj._element, t);
					obj._outlineBase = base;
					obj.setElement(this.getPaddedElement(this.fed(obj, base), t));
					obj.setPositionByOrigin(center, 'center', 'center');
					obj.setCoords();
				},
				watch() {
					if (this.reshaping) return;
					const due = window.maker.canvas.getObjects().filter(o => (o.type === 'image' || o.type === 'sprite') && this.thickness(o) > 0 && (this.shapeOf(o) || null) !== (o.__pfxCutFor || null));
					if (!due.length) return;
					this.reshaping = true;
					setTimeout(() => {
						try {
							due.forEach(o => this.reshape(o));
						} finally {
							this.reshaping = false;
							window.maker.canvas.requestRenderAll();
						}
					}, 0);
				},
				padSprite(obj, force) {
					const f = (obj.filters || []).find(x => x && x.type === 'OutlineFilter'), t = f ? f.thickness : 0, pad = obj.pfxPad || 0;
					if (!t) obj.__pfxCutFor = null;
					if ((t === pad && !force) || !obj.spriteWidth || !obj.spriteHeight) return obj.applyFilters();
					const center = obj.getCenterPoint(), iw = obj.spriteWidth - pad * 2, ih = obj.spriteHeight - pad * 2;
					const base = obj._outlineBase || (pad ? this.sheet(obj._originalElement, obj.spriteWidth, obj.spriteHeight, pad, 0) : obj._originalElement);
					obj.set({ spriteWidth: iw + t * 2, spriteHeight: ih + t * 2 });
					if (typeof obj.createTmpCanvas === 'function') obj.createTmpCanvas();
					obj.setElement(t ? this.sheet(this.fed(obj, base, iw, ih), iw, ih, 0, t) : base);
					obj.set({ width: iw + t * 2, height: ih + t * 2 });
					if (t) {
						obj.pfxPad = t;
						obj._outlineBase = base;
						if (base.tagName === 'IMG' && /^https?:/.test(base.src)) obj.pfxSrc = base.src;
					} else {
						delete obj.pfxPad;
						delete obj._outlineBase;
					}
					if (obj.spriteImages && obj.spriteIndex >= obj.spriteImages.length) obj.spriteIndex = 0;
					obj.setPositionByOrigin(center, 'center', 'center');
					obj.setCoords();
				},
				// row of fw fh frames from > to redraw
				sheet(el, fw, fh, from, to) {
					const iw = fw - from * 2, ih = fh - from * 2, n = Math.max(1, Math.round((el.naturalWidth || el.width) / fw));
					const c = fabric.util.createCanvasElement(), x = c.getContext('2d');
					c.width = n * (iw + to * 2);
					c.height = ih + to * 2;
					for (let i = 0; i < n; i++) x.drawImage(el, i * fw + from, from, iw, ih, i * (iw + to * 2) + to, to, iw, ih);
					return c;
				},
				trim(element, thickness) {
					if (!thickness) return element;
					const w = (element.naturalWidth || element.width) - thickness * 2, h = (element.naturalHeight || element.height) - thickness * 2;
					if (w <= 0 || h <= 0) return element;
					const c = fabric.util.createCanvasElement();
					c.width = w;
					c.height = h;
					c.getContext('2d').drawImage(element, -thickness, -thickness);
					return c;
				},
				init() {
					const debouncedApply = PicMixMakerExtension.utils.debounce(() => {
						const activeObjects = window.maker.canvas.getActiveObjects();
						if (activeObjects.length > 0) {
							window.maker.setCanvasLoading(true);
							setTimeout(() => {
								try {
									activeObjects.forEach(obj => {
										const targetObj = PicMixMakerExtension.utils.target(obj);
										if (targetObj && targetObj.isType && targetObj.isType('sprite')) this.padSprite(targetObj);
										else if (targetObj && typeof targetObj.applyFilters === 'function') {
											targetObj.applyFilters();
										}
									});
									window.maker.canvas.renderAll();
									PicMixMakerExtension.utils.history();
								} finally {
									window.maker.setCanvasLoading(false);
								}
							}, 10);
						}
					}, 100);
					const settle = PicMixMakerExtension.utils.debounce(() => {
						const gifs = window.maker.canvas.getActiveObjects().filter(obj => obj.isType && obj.isType('sprite'));
						gifs.forEach(obj => {
							if ((obj.filters || []).length) PicMixMakerExtension.features.keepOnDuplicate.refilter(obj);
							else obj.applyFilters();
						});
						if (!gifs.length) return;
						window.maker.canvas.requestRenderAll();
						PicMixMakerExtension.utils.history();
					}, 350);
					window.maker.canvas.on('before:render', () => this.watch());
					$('#mk-stroke-width-input, #mk-stroke-color-input').on('change', settle);
					$('#mk-stroke-width-input, #mk-stroke-color-input').on('input', () => {
						const width = parseInt($('#mk-stroke-width-input').val());
						const color = $('#mk-stroke-color-input').val();
						const activeObjects = window.maker.canvas.getActiveObjects();
						activeObjects.forEach(obj => {
							if (window.maker.isTextObject(obj)) {
								return;
							}
							const targetObj = obj;
							if (!targetObj || !Array.isArray(targetObj.filters)) return;
							const hasOutlineBefore = targetObj.filters.some(f => f && f.type === 'OutlineFilter');
							if (targetObj.isType('sprite')) {
								let filter = targetObj.filters.find(f => f && f.type === 'OutlineFilter');
								if (width > 0) {
									if (!filter) {
										filter = new fabric.Image.filters.OutlineFilter();
										targetObj.filters.push(filter);
									}
									filter.thickness = width;
									filter.color = color;
								} else {
									targetObj.filters = targetObj.filters.filter(f => f && f.type !== 'OutlineFilter');
								}
							} else {
								// pad the unfiltered picture but let's not THROW THE PICTURE 9000 MILES
								const center = obj.getCenterPoint();
								let filter = targetObj.filters.find(f => f && f.type === 'OutlineFilter');
								const base = targetObj._outlineBase || this.trim(targetObj._originalElement || targetObj._element, filter ? filter.thickness : 0);
								if (width > 0) {
									if (!filter) {
										filter = new fabric.Image.filters.OutlineFilter();
										targetObj.filters.push(filter);
									}
									filter.thickness = width;
									filter.color = color;
									targetObj._outlineBase = base;
									targetObj.setElement(this.getPaddedElement(this.fed(targetObj, base), width));
								} else if (hasOutlineBefore) {
									targetObj.filters = targetObj.filters.filter(f => f && f.type !== 'OutlineFilter');
									delete targetObj._outlineBase;
									targetObj.__pfxCutFor = null;
									targetObj.setElement(base);
								}
								obj.setPositionByOrigin(center, 'center', 'center');
							}
							if (window.maker.isTextObject(obj)) {
								window.maker.setDirtyTextObject(obj);
							}
							obj.setCoords();
						});
						debouncedApply();
					});
				},
				updatePanelState(firstObject) {
					const targetObj = PicMixMakerExtension.utils.target(firstObject);
					if (!targetObj || !Array.isArray(targetObj.filters)) {
						$('#mk-stroke-width-input').val(0);
						$('#mk-stroke-color-input').val('#ffffff');
						return;
					}
					const filter = targetObj.filters.find(f => f && f.type === 'OutlineFilter');
					if (filter) {
						$('#mk-stroke-width-input').val(filter.thickness);
						$('#mk-stroke-color-input').val(filter.color);
					} else {
						$('#mk-stroke-width-input').val(0);
						$('#mk-stroke-color-input').val('#ffffff');
					}
				}
			},
			blur: {
				init() {
					const debouncedApply = PicMixMakerExtension.utils.debounce(() => {
						const PME = PicMixMakerExtension;
						const isPixelate = $('#mk-blur-type-toggle').is(':checked');
						const value = parseInt($('#mk-blur-amount-input').val());
						PicMixMakerExtension.utils.filterEach((targetObj) => {
							targetObj.filters = (targetObj.filters || []).filter(f => f && f.type !== 'StackBlurFilter' && f.type !== 'Pixelate');
							if (value > 0) {
								targetObj.filters.push(isPixelate ? new fabric.Image.filters.Pixelate({ blocksize: value + 1 }) : new fabric.Image.filters.StackBlurFilter({ radius: value }));
							}
						});
					}, 150);
					$('#mk-blur-amount-input, #mk-blur-type-toggle').on('input change', debouncedApply);
				},
				updatePanelState(firstObject) {
                    const targetObj = firstObject && (PicMixMakerExtension.utils.target(firstObject));
                    if (!targetObj || !Array.isArray(targetObj.filters)) {
                        $('#mk-blur-type-toggle').prop('checked', false);
                        $('#mk-blur-amount-input').val(0);
                        return;
                    }
					const blurFilter = targetObj.filters.find(f => f && f.type === 'StackBlurFilter');
					const pixelateFilter = targetObj.filters.find(f => f && f.type === 'Pixelate');
					if (pixelateFilter) {
						$('#mk-blur-type-toggle').prop('checked', true);
						$('#mk-blur-amount-input').val(pixelateFilter.blocksize - 1);
					} else if (blurFilter) {
						$('#mk-blur-type-toggle').prop('checked', false);
						$('#mk-blur-amount-input').val(blurFilter.radius);
					} else {
						$('#mk-blur-type-toggle').prop('checked', false);
						$('#mk-blur-amount-input').val(0);
					}
				}
			},
			imageSettings: {
				KINDS: [['saturation', 'PfxSaturation', 'saturation'], ['contrast', 'PfxContrast', 'contrast'], ['luminosity', 'PfxBrightness', 'brightness']],
				init() {
					const apply = PicMixMakerExtension.utils.debounce(() => this.apply(), 150);
					$(this.KINDS.map(([id]) => `#mk-image-${id}-input`).join(', ')).on('input change', apply);
				},
				apply() {
					const F = fabric.Image.filters;
					const values = this.KINDS.map(([id]) => +$(`#mk-image-${id}-input`).val() / 100);
					PicMixMakerExtension.utils.filterEach((target) => {
						let filters = target.filters || [];
						this.KINDS.forEach(([, type, key], i) => {
							const v = values[i], at = filters.findIndex(f => f && f.type === type);
							if (!v) filters = filters.filter(f => !f || f.type !== type);
							else if (at >= 0) filters[at][key] = v;
							else if (F[type]) filters.push(new F[type]({ [key]: v }));
						});
						target.filters = filters;
					});
				},
				updatePanelState(first) {
					const target = first && (PicMixMakerExtension.utils.target(first)), filters = target && target.filters || [];
					this.KINDS.forEach(([id, type, key]) => {
						const f = filters.find(x => x && x.type === type);
						$(`#mk-image-${id}-input`).val(f ? Math.round(f[key] * 100) : 0);
					});
				}
			},
			rainbow: {
				kind: null,
				HEAVY_MS: 150,
				redrawMs: new WeakMap(),
				lastKey: new WeakMap(),
				reported: new WeakSet(),
				liveTimer: null,
				init() {
					const $m = $('#mk-rainbow-panel'), $e = $('#mk-rainbow-edit-panel');
					$m.on('change', '#mk-rainbow-enable-toggle, #mk-gradient-enable-toggle', (ev) => {
						const kind = ev.currentTarget.id === 'mk-rainbow-enable-toggle' ? 'rainbow' : 'gradient';
						if (ev.currentTarget.checked) this.choose(kind);
						else this.remove();
					});
					$m.on('click', '.pfx-grad-pick, .pfx-grad-edit', (ev) => this.choose($(ev.currentTarget).attr('data-kind')));
					$e.on('input', 'input', () => {
						this.syncLabels();
						this.scheduleLive();
					});
					$e.on('change', 'input', () => this.release());
					$e.on('keydown', 'input', (ev) => ev.stopPropagation());
					$e.on('click', '.pfx-grad-swap', () => {
						const c1 = $('#mk-grad-color1').val();
						$('#mk-grad-color1').val($('#mk-grad-color2').val());
						$('#mk-grad-color2').val(c1);
						this.syncLabels();
						this.release();
					});
					this.syncLabels();
				},
				targets() {
					return window.maker.canvas.getActiveObjects().map(obj => ({
						obj,
						target: PicMixMakerExtension.utils.target(obj)
					})).filter(t => t.target);
				},
				findFilter(target) {
					return target && Array.isArray(target.filters) ? target.filters.find(f => f && f.type === 'GradientOverlayFilter') : null;
				},
				tilesFor(obj) {
					if (obj && obj.isType && obj.isType('sprite') && obj.spriteWidth > 0 && obj.spriteHeight > 0) {
						const el = obj._originalElement || (obj.getElement && obj.getElement());
						const w = el && (el.naturalWidth || el.width), h = el && (el.naturalHeight || el.height);
						if (w && h) return [Math.max(1, Math.round(w / obj.spriteWidth)), Math.max(1, Math.round(h / obj.spriteHeight))];
					}
					return [1, 1];
				},
				readPanel(kind) {
					const v = id => parseInt($(id).val(), 10) || 0;
					const params = { preset: kind, opacity: v('#mk-grad-opacity') / 100, hueShift: v('#mk-grad-tint'), angle: v('#mk-grad-rotation'), scale: (v('#mk-grad-size') || 100) / 100 };
					params.colors = kind === 'gradient' ? [$('#mk-grad-color1').val(), $('#mk-grad-color2').val()] : fabric.Image.filters.GradientOverlayFilter.RAINBOW.slice();
					return params;
				},
				loadPanel(f) {
					$('#mk-grad-opacity').val(Math.round((f.opacity == null ? 0.5 : f.opacity) * 100));
					$('#mk-grad-tint').val(Math.round(f.hueShift || 0));
					$('#mk-grad-rotation').val(Math.round((((f.angle || 0) % 360) + 360) % 360));
					$('#mk-grad-size').val(Math.round((f.scale > 0 ? f.scale : 1) * 100));
					if (f.preset === 'gradient' && Array.isArray(f.colors) && f.colors.length) {
						$('#mk-grad-color1').val('#' + new fabric.Color(f.colors[0]).toHex().toLowerCase());
						$('#mk-grad-color2').val('#' + new fabric.Color(f.colors[f.colors.length - 1]).toHex().toLowerCase());
					}
					this.syncLabels();
				},
				syncLabels() {
					$('#mk-rainbow-panel .pfx-grad-swatch').css('background', `linear-gradient(90deg, ${$('#mk-grad-color1').val()}, ${$('#mk-grad-color2').val()})`);
				},
				setToggles(kind) {
					$('#mk-rainbow-enable-toggle').prop('checked', kind === 'rainbow');
					$('#mk-gradient-enable-toggle').prop('checked', kind === 'gradient');
					$('#mk-rainbow-panel .pfx-grad-edit').each(function() {
						$(this).toggleClass('pfx-on', $(this).attr('data-kind') === kind);
					});
				},
				showMain() {
					$('.context-panel').hide();
					$('#mk-rainbow-panel').show();
				},
				showEdit(kind) {
					this.kind = kind;
					$('#mk-rainbow-edit-panel .pfx-grad-title').toggle(kind === 'gradient');
					$('#mk-rainbow-edit-panel').toggleClass('pfx-no-colors', kind !== 'gradient');
					$('.context-panel').hide();
					$('#mk-rainbow-edit-panel').show();
					this.updateNote();
				},
				// picked Rainbow or Gradient put it on the selected pic
				choose(kind) {
					const targets = this.targets();
					if (!targets.length) return;
					const first = this.findFilter(targets[0].target);
					if (first && first.preset === kind) {
						this.loadPanel(first);
					} else {
						if (!first) {
							$('#mk-grad-opacity').val(50);
							$('#mk-grad-tint').val(0);
							$('#mk-grad-rotation').val(0);
							$('#mk-grad-size').val(100);
							this.syncLabels();
						}
						this.applyNew(kind);
					}
					this.setToggles(kind);
					this.showEdit(kind);
				},
				applyNew(kind) {
					const params = this.readPanel(kind);
					this.targets().forEach(({ obj, target }) => {
						target.filters = (target.filters || []).filter(f => f && f.type !== 'GradientOverlayFilter');
						const [tilesX, tilesY] = this.tilesFor(target);
						const f = new fabric.Image.filters.GradientOverlayFilter(Object.assign({ tilesX, tilesY }, params));
						target.filters.push(f);
						this.lastKey.set(f, JSON.stringify(params));
						this.refresh(obj, target, true);
					});
					window.maker.canvas.requestRenderAll();
					this.updateNote();
				},
				cost() {
					return this.targets().reduce((sum, { target }) => sum + (this.redrawMs.get(target) || 0), 0);
				},
				scheduleLive() {
					if (this.liveTimer) return;
					const cost = this.cost();
					if (cost >= this.HEAVY_MS) { // wait for slider :|
						this.updateNote();
						return;
					}
					this.liveTimer = setTimeout(() => {
						this.liveTimer = null;
						this.update(false);
					}, Math.max(30, cost * 2));
				},
				release() {
					clearTimeout(this.liveTimer);
					this.liveTimer = null;
					this.update(true);
				},
				update(final) {
					const kind = this.kind;
					if (!kind) return;
					const params = this.readPanel(kind);
					const key = JSON.stringify(params);
					let changed = false;
					this.targets().forEach(({ obj, target }) => {
						const f = this.findFilter(target);
						if (!f) return;
						if (this.lastKey.get(f) !== key) { // only redraw if something actually changed...
							Object.assign(f, params);
							this.lastKey.set(f, key);
							this.redraw(obj, target);
							changed = true;
						}
						if (final) this.saved(obj);
					});
					if (changed) window.maker.canvas.requestRenderAll();
					this.updateNote();
				},
				remove() {
					this.targets().forEach(({ obj, target }) => {
						if (!this.findFilter(target)) return;
						target.filters = target.filters.filter(f => f && f.type !== 'GradientOverlayFilter');
						this.refresh(obj, target, true);
					});
					window.maker.canvas.requestRenderAll();
					this.setToggles(null);
				},
				refresh(obj, target, final) {
					this.redraw(obj, target);
					if (final) this.saved(obj);
				},
				// profiling the re-filter
				redraw(obj, target) {
					const t0 = performance.now();
					if (window.maker.isTextObject(obj)) window.maker.setDirtyTextObject(obj);
					target.applyFilters();
					const ms = performance.now() - t0;
					this.redrawMs.set(target, ms);
					if (ms >= 100) this.report(target, ms);
				},
				saved(obj) {
					window.maker.canvas.fire('object:modified', { target: obj });
					PicMixMakerExtension.utils.history();
				},
				updateNote() {
					$('#mk-rainbow-edit-panel').toggleClass('pfx-slow', this.cost() >= this.HEAVY_MS);
				},
				// one console line per slow af pic
				report(target, ms) {
					if (this.reported.has(target)) return;
					this.reported.add(target);
					try {
						const el = target._originalElement || {};
						const w = el.naturalWidth || el.width || 0, h = el.naturalHeight || el.height || 0;
						const [tx, ty] = this.tilesFor(target);
						const be = fabric.filterBackend;
						const engine = !be ? 'none yet' : be.gl ? `WebGL (work area ${be.tileSize}px, graphics card max ${fabric.maxTextureSize || '?'}px)` : 'plain canvas (no WebGL)';
						const others = (target.filters || []).filter(f => f && f.type !== 'GradientOverlayFilter').map(f => f.type);
						console.info(`[pictweax] Rainbow/Gradient redraw took ${Math.round(ms)} ms on ${target.isType && target.isType('sprite') ? 'an animated' : 'a'} sticker: ` +
							`image ${w}x${h} px (${tx}x${ty} = ${tx * ty} frames), filter engine: ${engine}, other filters on it: ${others.length ? others.join(', ') : 'none'}.` +
							(ms >= this.HEAVY_MS ? ' Live preview is off for this sticker.' : ''));
					} catch (e) {}
				},
				updatePanelState(firstObject) {
					const target = firstObject && (PicMixMakerExtension.utils.target(firstObject));
					const f = this.findFilter(target);
					const kind = f ? (f.preset === 'gradient' ? 'gradient' : 'rainbow') : null;
					this.setToggles(kind);
					if (f) this.loadPanel(f);
					this.updateNote();
					if ($('#mk-rainbow-edit-panel').is(':visible')) {
						if (!kind) this.showMain();
						else if (kind !== this.kind) this.showEdit(kind);
					}
				}
			},
			duotone: {
				init() {
					const debouncedApply = PicMixMakerExtension.utils.debounce(() => this.apply(), 150);
					$('#mk-duotone-panel').on('input change', '#mk-duotone-color1-input, #mk-duotone-color2-input, #mk-duotone-enable-toggle', debouncedApply);
					$('#mk-duotone-enable-toggle').on('change', function() {
						const isEnabled = $(this).is(':checked');
						$('#mk-duotone-panel [data-section="duotone-colors"]').css({
							'opacity': isEnabled ? 1 : 0.5,
							'pointer-events': isEnabled ? 'auto' : 'none'
						});
					}).trigger('change');
				},
				apply() {
					const PME = PicMixMakerExtension;
					const isEnabled = $('#mk-duotone-enable-toggle').is(':checked');
					const color1 = $('#mk-duotone-color1-input').val();
					const color2 = $('#mk-duotone-color2-input').val();
					PicMixMakerExtension.utils.filterEach((targetObj) => {
						targetObj.filters = (targetObj.filters || []).filter(f => f && !f.isDuotone);
						if (isEnabled) {
							const grayscale = new fabric.Image.filters.Grayscale();
							grayscale.isDuotone = true;
							const blendMultiply = new fabric.Image.filters.BlendColor({
								color: color1,
								mode: 'multiply'
							});
							blendMultiply.isDuotone = true;
							const blendLighten = new fabric.Image.filters.BlendColor({
								color: color2,
								mode: 'lighten'
							});
							blendLighten.isDuotone = true;
							targetObj.filters.push(grayscale, blendMultiply, blendLighten);
						}
					});
				},
				updatePanelState(firstObject) {
                    const targetObj = firstObject && (PicMixMakerExtension.utils.target(firstObject));
                    if (!targetObj || !Array.isArray(targetObj.filters)) {
                        $('#mk-duotone-enable-toggle').prop('checked', false).triggerHandler('change');
                        $('#mk-duotone-color1-input').val('#E9749C');
                        $('#mk-duotone-color2-input').val('#243E82');
                        return;
                    }
					const blendMultiply = targetObj.filters.find(f => f && f.isDuotone && f.type === 'BlendColor' && f.mode === 'multiply');
					const blendLighten = targetObj.filters.find(f => f && f.isDuotone && f.type === 'BlendColor' && f.mode === 'lighten');
					const isEnabled = !!(blendMultiply && blendLighten);
					$('#mk-duotone-enable-toggle').prop('checked', isEnabled).triggerHandler('change');
					if (isEnabled) {
						$('#mk-duotone-color1-input').val(blendMultiply.color);
						$('#mk-duotone-color2-input').val(blendLighten.color);
					} else {
						$('#mk-duotone-color1-input').val('#E9749C');
						$('#mk-duotone-color2-input').val('#243E82');
					}
				}
			},
			clearFilters: {
				apply() {
					PicMixMakerExtension.utils.filterEach((targetObj) => {
						targetObj.filters = [];
					});
				}
			},
			skewer: {
				isEnabled: false,
				originalMethods: {},
				init() {
					this.originalMethods = {
						lockUniScaling: fabric.Object.prototype.lockUniScaling,
						lockSkewingX: fabric.Object.prototype.lockSkewingX,
						lockSkewingY: fabric.Object.prototype.lockSkewingY,
						_drawControl: fabric.Object.prototype._drawControl
					};
					PicMixMakerExtension.ui.$skewerButton.on('click', () => this.toggle());
					['selection:created', 'selection:updated'].forEach(evt => {
						window.maker.canvas.on(evt, (e) => this.updateObjectState(e.target));
					});
				},
				toggle() {
					this.isEnabled = !this.isEnabled;
					this.isEnabled ? this.enable() : this.disable();
					this.updateObjectState(window.maker.canvas.getActiveObject());
					window.maker.canvas.requestRenderAll();
				},
				enable() {
					PicMixMakerExtension.ui.$skewerButton.addClass('active');
					fabric.Object.prototype.lockUniScaling = false;
					fabric.Object.prototype.lockSkewingX = false;
					fabric.Object.prototype.lockSkewingY = false;
					fabric.Object.prototype.setControlsVisibility({
						mt: true,
						mb: true,
						mr: true,
						ml: true
					});
					fabric.Object.prototype._drawControl = function(controlName, ctx, methodName, left, top, angle) {
						ctx.save();
						ctx.translate(left, top);
						ctx.rotate(angle);
						ctx.fillStyle = '#808080';
						const dotRadius = this.cornerSize / 9;
						const dotSpacing = this.cornerSize / 3;
						let [offsetX, offsetY] = [0, 0];
						const offsetAmount = this.cornerSize * 0.4;
						if (['mt', 'mb'].includes(controlName)) offsetY = (controlName === 'mt' ? -1 : 1) * offsetAmount / 2;
						if (['ml', 'mr'].includes(controlName)) offsetX = (controlName === 'ml' ? -1 : 1) * offsetAmount / 2;
						ctx.translate(offsetX, offsetY);
						if (['mt', 'mb'].includes(controlName)) {
							for (let i = -1; i <= 1; i++) {
								ctx.beginPath();
								ctx.arc(dotSpacing * i, 13, dotRadius, 0, 2 * Math.PI);
								ctx.fill();
							}
						} else if (['ml', 'mr'].includes(controlName)) {
							for (let i = -1; i <= 1; i++) {
								ctx.beginPath();
								ctx.arc(13, dotSpacing * i, dotRadius, 0, 2 * Math.PI);
								ctx.fill();
							}
						} else {
							PicMixMakerExtension.features.skewer.originalMethods._drawControl.call(this, controlName, ctx, methodName, 0, 0, 0);
						}
						ctx.restore();
					};
				},
				disable() {
					PicMixMakerExtension.ui.$skewerButton.removeClass('active');
					fabric.Object.prototype.lockUniScaling = this.originalMethods.lockUniScaling;
					fabric.Object.prototype.lockSkewingX = this.originalMethods.lockSkewingX;
					fabric.Object.prototype.lockSkewingY = this.originalMethods.lockSkewingY;
					fabric.Object.prototype.setControlsVisibility({
						mt: false,
						mb: false,
						mr: false,
						ml: false
					});
					fabric.Object.prototype._drawControl = this.originalMethods._drawControl;
				},
				updateObjectState(target) {
					if (target) {
						target.lockUniScaling = !this.isEnabled;
						target.lockSkewingX = !this.isEnabled;
						target.lockSkewingY = !this.isEnabled;
						if (!this.isEnabled && !target.__pfxSkew) return;
						target.setControlsVisibility({ mt: this.isEnabled, mb: this.isEnabled, mr: this.isEnabled, ml: this.isEnabled });
						target.__pfxSkew = this.isEnabled;
						target.setCoords();
					}
				},
				updatePanelState() {
					PicMixMakerExtension.ui.$skewerButton.toggleClass('active', this.isEnabled);
				}
			},
			alphaClip: {
				init() {
					PicMixMakerExtension.ui.$alphaClipButton.on('click', () => this.toggle());
					const render = fabric.Object.prototype.render;
					fabric.Object.prototype.render = function() {
						PicMixMakerExtension.utils.centerFix(this);
						const src = this._clippingSource, clip = this.clipPath;
						if (src && clip && clip.type === 'sprite' && src.type === 'sprite') {
							if (clip.animTimeout) {
								clearTimeout(clip.animTimeout);
								clip.animTimeout = null;
							}
							clip.pfxFrozen = true;
							if (clip.spriteIndex !== src.spriteIndex && clip.spriteImages && src.spriteIndex < clip.spriteImages.length) {
								clip.spriteIndex = src.spriteIndex;
								clip.dirty = true;
								this.dirty = true;
							}
						}
						return render.apply(this, arguments);
					};
					const draw = fabric.Object.prototype.drawObject, own = fabric.Object.prototype.needsItsOwnCache;
					fabric.Object.prototype.needsItsOwnCache = function() {
						return !!this._pfxHeldClip || own.apply(this, arguments);
					};
					fabric.Object.prototype.drawObject = function(ctx) {
						if (this.clipPath && PicMixMakerExtension.features.outline.shapeOff(this)) {
							const shape = this.clipPath;
							this.clipPath = null;
							try {
								return draw.apply(this, arguments);
							} finally {
								this.clipPath = shape;
							}
						}
						if (!this._pfxHeldClip || this.clipPath || ctx !== this._cacheContext) return draw.apply(this, arguments);
						this.clipPath = this._pfxHeldClip;
						try {
							return draw.apply(this, arguments);
						} finally {
							this.clipPath = null;
						}
					};
					window.maker.canvas.on({
						'object:modified': (opt) => this.onObjectModified(opt.target),
						'object:removed': (opt) => this.onObjectRemoved(opt.target),
						'object:moving': (opt) => this.follow(opt.target),
						'object:scaling': (opt) => this.follow(opt.target),
						'object:rotating': (opt) => this.follow(opt.target),
						'object:skewing': (opt) => this.follow(opt.target),
						'before:render': () => this.watch()
					});
					const base = fabric.Object.prototype.toObject, canvas0 = window.maker.canvas, whole = canvas0._toObjectMethod;
					let saving = 0;
					canvas0._toObjectMethod = function() {
						saving++;
						try {
							return whole.apply(this, arguments);
						} finally {
							saving--;
						}
					};
					fabric.Object.prototype.toObject = function(propertiesToInclude) {
						const out = base.call(this, propertiesToInclude);
						if (this.type === 'image' || this.type === 'sprite') {
							const infos = window.maker.stampInfos || [], info = infos.find(i => i && i.element === this._originalElement);
							const name = (info && info.name) || this.pfxStampName;
							if (name) out.pfxStampName = name;
						}
						if (!saving) return out;
						if (this._clippingSource) out.pfxClipped = true;
						if (this._pfxMask) out._pfxMask = true;
						if (this._pfxCutter) {
							out._pfxCutter = true;
							if (this._pfxOpacity != null) out._pfxOpacity = this._pfxOpacity;
						}
						return out;
					};
					const canvas = window.maker.canvas, load = canvas.loadFromJSON;
					canvas.loadFromJSON = function(json, done, reviver) {
						return load.call(this, json, function() {
							const r = done && done.apply(this, arguments);
							setTimeout(() => PicMixMakerExtension.features.alphaClip.relink(), 50);
							return r;
						}, reviver);
					};
					[0, 1500, 4000].forEach(ms => setTimeout(() => this.relink(), ms));
				},
				below(objects, i) {
					return objects.slice(0, i).reverse().find(obj => !obj.isFolder && !obj.isDrawingBackground && !obj._pfxCutter && (!obj.clipPath || obj.clipPath.__pfxMaskGroup || obj.clipPath.inverted || (obj._pfxMask && !obj._clippingSource)));
				},
				relink() {
					const canvas = window.maker.canvas, objects = canvas.getObjects(), mask = PicMixMakerExtension.features.imageMask;
					const live = (o) => objects.includes(o);
					const owners = new Map();
					objects.forEach((c, i) => {
						if (!c._pfxCutter) return;
						const t = objects.slice(0, i).reverse().find(o => !o.isDrawingBackground && !o._pfxCutter && !o.isFolder);
						if (!t || !t._pfxMask) return;
						if (!owners.has(t)) owners.set(t, []);
						owners.get(t).push(c);
					});
					let changed = false;
					objects.forEach(t => {
						if (!t._pfxMask || (t._pfxCutters || []).some(live)) return;
						const found = owners.get(t) || [];
						t._pfxCutters = found;
						changed = true;
						if (found.length) {
							if (t.clipPath && t.clipPath.inverted) t.clipPath = null;
							mask.build(t);
						} else {
							t._pfxMask = false;
							if (t.clipPath && t.clipPath.inverted) t.clipPath = null;
						}
					});
					objects.forEach(c => {
						if (c._pfxCutter && !mask.targetsOf(c).length) {
							mask.restore(c);
							changed = true;
						}
					});
					objects.forEach((t, i) => {
						const clip = t.clipPath;
						if (t._clippingSource && live(t._clippingSource)) return;
						if (!clip || clip.__pfxMaskGroup || clip.inverted) return;
						if (!t.pfxClipped && !(clip.absolutePositioned && t.shapeIndex == null && !t.isText && !t.isTextClip && /^(image|sprite)$/.test(clip.type))) return;
						const src = this.below(objects, i);
						delete t.pfxClipped;
						changed = true;
						if (!src) {
							t.clipPath = null;
							t._clippingSource = null;
							mask.build(t);
							return;
						}
						t._clippingSource = src;
						this.updateClipPath(t, src);
					});
					if (!changed) return;
					mask.reach();
					canvas.requestRenderAll();
					setTimeout(() => PicMixMakerExtension.features.layerEditor.update && PicMixMakerExtension.features.layerEditor.update(), 0);
				},
				toggle() {
					const activeObject = window.maker.canvas.getActiveObject();
					if (!activeObject) return alert('please select an object to apply alpha clipping');
					if (activeObject.clipPath && !(activeObject._pfxMask && !activeObject._clippingSource)) {
						activeObject.set({
							clipPath: null,
							_clippingSource: null
						});
						PicMixMakerExtension.features.imageMask.build(activeObject);
						setTimeout(() => PicMixMakerExtension.features.layerEditor.update(), 0);
					} else {
						const objects = window.maker.canvas.getObjects();
						const activeObjectIndex = objects.indexOf(activeObject);
						const clipObject = objects.slice(0, activeObjectIndex).reverse().find(obj => !obj.isFolder && !obj._pfxCutter && (!obj.clipPath || obj.clipPath.__pfxMaskGroup || (obj._pfxMask && !obj._clippingSource)));
						if (clipObject) {
							activeObject._clippingSource = clipObject;
							this.updateClipPath(activeObject, clipObject);
						} else {
							alert('there is no unclipped layer below the selected object to use as a clip source');
						}
					}
					window.maker.canvas.requestRenderAll();
				},
				updateClipPath(clippedObject, newClipSource) {
					if (!clippedObject || !newClipSource) return;
					newClipSource.clone(clonedClipObject => {
						clonedClipObject.absolutePositioned = true;
						if (newClipSource._pfxCutter) clonedClipObject.set({ opacity: 1, visible: true });
						this.place(clonedClipObject, newClipSource);
						clippedObject.set({
							clipPath: clonedClipObject
						});
						PicMixMakerExtension.features.imageMask.build(clippedObject);
						window.maker.canvas.requestRenderAll();
						const layers = PicMixMakerExtension.features.layerEditor;
						if (layers.$panel && layers.$panel.hasClass('is-visible')) layers.update();
						if (typeof window.maker.updatePanel === 'function') window.maker.updatePanel();
					});
				},
				follow(target) {
					if (!target) return;
					const moved = target.type === 'activeSelection' ? target.getObjects() : [target];
					window.maker.canvas.getObjects().forEach(obj => {
						const clip = obj.clipPath || obj._pfxHeldClip;
						if (!clip || !moved.includes(obj._clippingSource)) return;
						this.place(clip, obj._clippingSource);
						obj.dirty = true;
					});
				},
				// group selection persim berry
				place(clip, src) {
					const o = fabric.util.qrDecompose(src.calcTransformMatrix());
					clip.set({ flipX: false, flipY: false });
					clip.set({ originX: 'center', originY: 'center', left: o.translateX, top: o.translateY, scaleX: o.scaleX, scaleY: o.scaleY, angle: o.angle, skewX: o.skewX, skewY: o.skewY });
					clip.__pfxKey = this.key(src);
				},
				key(src) {
					return src.calcTransformMatrix().map(n => Math.round(n * 1000)).join();
				},
				watch() {
					const mask = PicMixMakerExtension.features.imageMask;
					window.maker.canvas.getObjects().forEach(obj => {
						const src = obj._clippingSource, clip = obj.clipPath;
						if (src && clip && !clip.__pfxMaskGroup && clip.__pfxKey !== this.key(src)) {
							this.place(clip, src);
							obj.dirty = true;
						}
						if (!obj._pfxMaskGroup || !obj._pfxMaskClones) return;
						const holes = mask.holes(obj);
						if (obj._pfxMaskClones.some(k => holes.includes(k.__pfxFrom) && k.__pfxKey !== this.key(k.__pfxFrom))) mask.group(obj);
					});
				},
				onObjectModified(modifiedObject) {
					const moved = modifiedObject && modifiedObject.type === 'activeSelection' ? modifiedObject.getObjects() : [modifiedObject];
					window.maker.canvas.getObjects().forEach(obj => {
						if (obj._clippingSource && moved.includes(obj._clippingSource)) {
							this.updateClipPath(obj, obj._clippingSource);
						}
					});
				},
				onObjectRemoved(removedObject) {
					window.maker.canvas.getObjects().forEach(obj => {
						if (obj._clippingSource === removedObject) {
							obj.set({
								clipPath: null,
								_clippingSource: null
							});
							PicMixMakerExtension.features.imageMask.build(obj);
						}
					});
				},
				updatePanelState(firstObject) {
					PicMixMakerExtension.ui.$alphaClipButton.toggleClass('active', !!firstObject.clipPath && !!firstObject._clippingSource);
					PicMixMakerExtension.ui.$imageMaskButton.toggleClass('active', !!(firstObject._pfxMask || firstObject._pfxCutter));
				}
			},
			imageMask: {
				init() {
					const canvas = window.maker.canvas;
					PicMixMakerExtension.ui.$imageMaskButton.on('click', () => this.toggle());
					['selection:created', 'selection:updated', 'selection:cleared'].forEach(evt => canvas.on(evt, () => this.reach()));
					canvas.on('object:removed', () => setTimeout(() => this.tidy(), 0));
					['object:moving', 'object:scaling', 'object:rotating', 'object:skewing'].forEach(evt => canvas.on(evt, (e) => this.follow(e.target, false)));
					canvas.on('object:modified', (e) => this.follow(e.target, true));
				},
				cutters(t) {
					return (t._pfxCutters || []).filter(c => window.maker.canvas.getObjects().includes(c));
				},
				targetsOf(cutter) {
					return window.maker.canvas.getObjects().filter(o => (o._pfxCutters || []).includes(cutter));
				},
				holes(t) {
					const src = t._clippingSource, own = this.cutters(t);
					return src && window.maker.canvas.getObjects().includes(src) ? own.concat(this.cutters(src).filter(c => !own.includes(c))) : own;
				},
				users(t) {
					return window.maker.canvas.getObjects().filter(o => o._clippingSource === t);
				},
				copy(c, done) {
					if (c.type === 'image' && c._element && !c.clipPath) return done(new fabric.Image(c._element, { width: c.width, height: c.height, cropX: c.cropX, cropY: c.cropY }));
					c.clone(done);
				},
				copyCutters(orig, dup, cuts) {
					setTimeout(() => {
						const canvas = window.maker.canvas, a = orig.getCenterPoint(), b = dup.getCenterPoint();
						if (!canvas.getObjects().includes(dup)) return;
						Promise.all(cuts.map(c => new Promise(done => c.clone(done)))).then(made => {
							let at = canvas.getObjects().indexOf(dup) + 1;
							made.forEach((n, i) => {
								n._pfxCutter = true;
								n._pfxOpacity = cuts[i]._pfxOpacity;
								if (dup.pfxFolder) n.pfxFolder = dup.pfxFolder;
								n.set({ left: n.left + b.x - a.x, top: n.top + b.y - a.y, opacity: 0 });
								n.evented = false;
								canvas.insertAt(n, at++);
								n.setCoords();
							});
							dup._pfxMask = true;
							dup._pfxCutters = made;
							this.build(dup);
							this.after(dup);
						});
					}, 80);
				},
				canMerge(cutter) {
					const ts = cutter && cutter._pfxCutter ? this.targetsOf(cutter) : [];
					return ts.length > 0 && ts.every(t => t.type === 'image' || t.type === 'sprite');
				},
				shape(t, k) {
					const sprite = t.type === 'sprite', el = t._filteredEl || t._originalElement;
					const fx = sprite ? 1 : t._filterScalingX || 1, fy = sprite ? 1 : t._filterScalingY || 1, cx = sprite ? 0 : t.cropX || 0, cy = sprite ? 0 : t.cropY || 0;
					const c = fabric.util.createCanvasElement();
					c.width = sprite ? t.spriteWidth : el.width;
					c.height = sprite ? t.spriteHeight : el.height;
					const u = fabric.util, m = u.multiplyTransformMatrices(u.multiplyTransformMatrices(t.calcTransformMatrix(), [1, 0, 0, 1, -t.width / 2 - cx, -t.height / 2 - cy]), [1 / fx, 0, 0, 1 / fy, 0, 0]);
					const ctx = c.getContext('2d');
					ctx.setTransform(...u.invertTransform(m));
					k.render(ctx);
					return c;
				},
				merge(cutter) {
					const canvas = window.maker.canvas, ts = this.targetsOf(cutter);
					if (this.merging || !this.canMerge(cutter)) return;
					this.merging = true;
					canvas.discardActiveObject();
					const fs = PicMixMakerExtension.features.filterStrength, clip = PicMixMakerExtension.features.alphaClip;
					new Promise(done => this.copy(cutter, done)).then(k => {
						k.set({ opacity: 1, visible: true, shadow: null, globalCompositeOperation: 'source-over', objectCaching: false });
						clip.place(k, cutter);
						return Promise.all(ts.map(t => fs.bake(t, t, (c) => {
							const hole = this.shape(t, k), x = c.getContext('2d'), step = t.type === 'sprite' ? t.spriteWidth : c.width;
							x.globalCompositeOperation = 'destination-out';
							for (let at = 0; at < c.width; at += step) x.drawImage(hole, at, 0);
						})));
					}).then(() => {
						ts.forEach(t => {
							t._pfxCutters = (t._pfxCutters || []).filter(c => c !== cutter);
							if (!t._pfxCutters.length) {
								t._pfxMask = false;
								t._pfxMaskGroup = t._pfxMaskClones = null;
							}
							this.build(t);
							this.users(t).forEach(u => u._clippingSource === t && clip.updateClipPath(u, t));
						});
						canvas.remove(cutter);
						if (ts.length === 1 && !ts[0].pfxLocked) canvas.setActiveObject(ts[0]);
						this.after(ts[0]);
						PicMixMakerExtension.utils.history();
					}).catch(err => console.warn('[pictweax] merge failed', err)).finally(() => {
						this.merging = false;
						canvas.requestRenderAll();
					});
				},
				toggle() {
					const canvas = window.maker.canvas, active = canvas.getActiveObject();
					if (!active || active.type === 'activeSelection') return alert('please select one picture to use as the mask');
					if (active._pfxCutter) return this.release(active);
					if (active._pfxMask) return this.unmask(active);
					if (active.isType && active.isType('sprite')) return alert('an animated sticker can be cut by a mask, but the mask itself has to be a still picture');
					const objects = canvas.getObjects(), below = objects.slice(0, objects.indexOf(active)).reverse().find(o => !o.isDrawingBackground && !o._pfxCutter && !o.isFolder);
					if (!below) return alert('there is no picture below the selected one to cut');
					below._pfxMask = true;
					below._pfxCutters = this.cutters(below).concat(active);
					active._pfxCutter = true;
					active._pfxOpacity = active.opacity;
					active.set('opacity', 0);
					this.build(below);
					this.reach();
					this.after(active);
				},
				release(cutter) {
					this.targetsOf(cutter).forEach(t => {
						t._pfxCutters = t._pfxCutters.filter(c => c !== cutter);
						t._pfxCutters.length ? this.build(t) : this.unmask(t, true);
					});
					if (cutter._pfxCutter) this.restore(cutter);
					this.after(cutter);
				},
				unmask(t, quiet) {
					const was = this.cutters(t);
					t._pfxMask = false;
					t._pfxCutters = [];
					this.build(t);
					was.forEach(c => c._pfxCutter && !this.targetsOf(c).length && this.restore(c));
					if (!quiet) this.after(t);
				},
				reapply(cutter) {
					const ts = cutter._pfxWasCutting.filter(t => window.maker.canvas.getObjects().includes(t));
					delete cutter._pfxWasCutting;
					if (!ts.length || cutter._pfxCutter) return;
					cutter._pfxCutter = true;
					cutter._pfxOpacity = cutter.opacity;
					cutter.set('opacity', 0);
					ts.forEach(t => {
						t._pfxMask = true;
						t._pfxCutters = this.cutters(t).filter(c => c !== cutter).concat(cutter);
						this.build(t);
					});
					this.reach();
					this.after(cutter);
				},
				restore(cutter) {
					cutter.set({ opacity: cutter._pfxOpacity == null ? 1 : cutter._pfxOpacity, evented: true });
					delete cutter._pfxCutter;
					delete cutter._pfxOpacity;
				},
				build(t) {
					if (!t) return;
					const list = this.holes(t), turn = t._pfxBuild = (t._pfxBuild || 0) + 1;
					this.users(t).forEach(u => u !== t && this.build(u));
					if (!list.length) {
						t._pfxMaskGroup = t._pfxMaskClones = null;
						return this.attach(t);
					}
					Promise.all(list.map(c => new Promise(done => this.copy(c, done)))).then(clones => {
						if (t._pfxBuild !== turn) return;
						clones.forEach((k, i) => {
							k.set({ opacity: 1, visible: true, shadow: null });
							k.__pfxFrom = list[i];
						});
						t._pfxMaskClones = clones;
						this.group(t);
					});
				},
				group(t) {
					const clones = (t._pfxMaskClones || []).filter(k => this.holes(t).includes(k.__pfxFrom));
					if (!clones.length) return;
					clones.forEach(k => PicMixMakerExtension.features.alphaClip.place(k, k.__pfxFrom));
					const g = new fabric.Group(clones, { absolutePositioned: true, inverted: true });
					g.__pfxMaskGroup = true;
					t._pfxMaskGroup = g;
					this.attach(t);
				},
				attach(t) {
					if (!t || t._pfxHeldClip) return;
					const g = this.holes(t).length ? t._pfxMaskGroup : null, cur = t.clipPath;
					if (t._clippingSource && cur && !cur.__pfxMaskGroup) {
						cur.clipPath = g;
						cur.dirty = true;
					} else t.clipPath = g;
					t.dirty = true;
					window.maker.canvas.requestRenderAll();
				},
				follow(target, done) {
					if (!target) return;
					const moved = target.type === 'activeSelection' ? target.getObjects() : [target];
					if (!moved.some(o => o._pfxCutter)) return;
					window.maker.canvas.getObjects().forEach(t => {
						if (!this.holes(t).some(c => moved.includes(c))) return;
						done ? this.build(t) : this.group(t);
					});
				},
				after(obj) {
					const canvas = window.maker.canvas;
					canvas.requestRenderAll();
					if (obj) delete obj.__pictweax_thumb_cache;
					PicMixMakerExtension.features.alphaClip.updatePanelState(canvas.getActiveObject() || obj || {});
					setTimeout(() => PicMixMakerExtension.features.layerEditor.update(), 0);
				},
				reach() {
					const canvas = window.maker.canvas, on = canvas.getActiveObjects();
					canvas.getObjects().forEach(o => {
						if (o._pfxCutter) o.evented = on.includes(o);
					});
				},
				tidy() {
					const objs = window.maker.canvas.getObjects();
					objs.forEach(t => {
						if (!t._pfxMask || !t._pfxCutters) return;
						const left = this.cutters(t);
						if (left.length === t._pfxCutters.length) return this.attach(t);
						t._pfxCutters = left;
						left.length ? this.build(t) : this.unmask(t, true);
					});
					objs.forEach(o => o._pfxCutter && !this.targetsOf(o).length && this.restore(o));
					objs.forEach(t => (t._pfxMaskClones || []).some(k => !objs.includes(k.__pfxFrom)) && this.build(t));
					window.maker.canvas.requestRenderAll();
				}
			},
			blendMode: {
				modes: ['source-over', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity'],
				iconURIs: [
                    `data:image/svg+xml;utf8,%3C%3Fxml%20version%3D%221.0%22%20encoding%3D%22UTF-8%22%20standalone%3D%22no%22%3F%3E%3C!--%20Uploaded%20to%3A%20SVG%20Repo%2C%20www.svgrepo.com%2C%20Generator%3A%20SVG%20Repo%20Mixer%20Tools%20--%3E%3Csvg%20viewBox%3D%220%200%206.4%206.4%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20xmlns%3Asvg%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20id%3D%22layer2%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Anormal%3Bfill%3A%23ff0000%3Bfill-opacity%3A1%3Bstroke%3A%23000000%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9%22%20cx%3D%222.2%22%20cy%3D%222.2%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3Cg%20id%3D%22layer1%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Anormal%3Bfill%3A%230034ff%3Bfill-opacity%3A1%3Bstroke%3A%23ffffff%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9-5%22%20cx%3D%224.1999998%22%20cy%3D%224.1999998%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E`,
					`data:image/svg+xml;utf8,%3C%3Fxml%20version%3D%221.0%22%20encoding%3D%22UTF-8%22%20standalone%3D%22no%22%3F%3E%3C!--%20Uploaded%20to%3A%20SVG%20Repo%2C%20www.svgrepo.com%2C%20Generator%3A%20SVG%20Repo%20Mixer%20Tools%20--%3E%3Csvg%20viewBox%3D%220%200%206.4%206.4%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20xmlns%3Asvg%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20id%3D%22layer2%22%3E%3Ccircle%20style%3D%22mix-blend-mode%3Amultiply%3Bfill%3A%23ff0000%3Bfill-opacity%3A1%3Bstroke%3A%23000000%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9%22%20cx%3D%222.2%22%20cy%3D%222.2%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3Cg%20id%3D%22layer1%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Amultiply%3Bfill%3A%230034ff%3Bfill-opacity%3A1%3Bstroke%3A%23ffffff%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9-5%22%20cx%3D%224.1999998%22%20cy%3D%224.1999998%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E`, // multiply
					`data:image/svg+xml;utf8,%3C%3Fxml%20version%3D%221.0%22%20encoding%3D%22UTF-8%22%20standalone%3D%22no%22%3F%3E%3C!--%20Uploaded%20to%3A%20SVG%20Repo%2C%20www.svgrepo.com%2C%20Generator%3A%20SVG%20Repo%20Mixer%20Tools%20--%3E%3Csvg%20viewBox%3D%220%200%206.4%206.4%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20xmlns%3Asvg%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20id%3D%22layer2%22%3E%3Ccircle%20style%3D%22mix-blend-mode%3Amultiply%3Bfill%3A%23ff0000%3Bfill-opacity%3A1%3Bstroke%3A%23000000%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9%22%20cx%3D%222.2%22%20cy%3D%222.2%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3Cg%20id%3D%22layer1%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Ascreen%3Bfill%3A%230034ff%3Bfill-opacity%3A0.618182%3Bstroke%3A%23ffffff%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9-5%22%20cx%3D%224.1999998%22%20cy%3D%224.1999998%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E`, // screen
					`data:image/svg+xml;utf8,%3C%3Fxml%20version%3D%221.0%22%20encoding%3D%22UTF-8%22%20standalone%3D%22no%22%3F%3E%3C!--%20Uploaded%20to%3A%20SVG%20Repo%2C%20www.svgrepo.com%2C%20Generator%3A%20SVG%20Repo%20Mixer%20Tools%20--%3E%3Csvg%20viewBox%3D%220%200%206.4%206.4%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20xmlns%3Asvg%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20id%3D%22layer2%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Anormal%3Bfill%3A%23aa0000%3Bfill-opacity%3A1%3Bstroke%3A%23000000%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9%22%20cx%3D%222.2%22%20cy%3D%222.2%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3Cg%20id%3D%22layer1%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Aoverlay%3Bfill%3A%230034ff%3Bfill-opacity%3A1%3Bstroke%3A%23ffffff%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9-5%22%20cx%3D%224.1999998%22%20cy%3D%224.1999998%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E`, // overlay
					`data:image/svg+xml;utf8,%3C%3Fxml%20version%3D%221.0%22%20encoding%3D%22UTF-8%22%20standalone%3D%22no%22%3F%3E%3C!--%20Uploaded%20to%3A%20SVG%20Repo%2C%20www.svgrepo.com%2C%20Generator%3A%20SVG%20Repo%20Mixer%20Tools%20--%3E%3Csvg%20viewBox%3D%220%200%206.4%206.4%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20xmlns%3Asvg%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20id%3D%22layer2%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Anormal%3Bfill%3A%23ff0000%3Bfill-opacity%3A1%3Bstroke%3A%23000000%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9%22%20cx%3D%222.2%22%20cy%3D%222.2%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3Cg%20id%3D%22layer1%22%3E%3Ccircle%20style%3D%22opacity%3A0.788961%3Bmix-blend-mode%3Adarken%3Bfill%3A%230034ff%3Bfill-opacity%3A1%3Bstroke%3A%23ffffff%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9-5%22%20cx%3D%224.1999998%22%20cy%3D%224.1999998%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E`, // darken
					`data:image/svg+xml;utf8,%3C%3Fxml%20version%3D%221.0%22%20encoding%3D%22UTF-8%22%20standalone%3D%22no%22%3F%3E%3C!--%20Uploaded%20to%3A%20SVG%20Repo%2C%20www.svgrepo.com%2C%20Generator%3A%20SVG%20Repo%20Mixer%20Tools%20--%3E%3Csvg%20viewBox%3D%220%200%206.4%206.4%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20xmlns%3Asvg%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20id%3D%22layer2%22%3E%3Ccircle%20style%3D%22mix-blend-mode%3Amultiply%3Bfill%3A%23ff0000%3Bfill-opacity%3A1%3Bstroke%3A%23000000%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9%22%20cx%3D%222.2%22%20cy%3D%222.2%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3Cg%20id%3D%22layer1%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Ascreen%3Bfill%3A%230034ff%3Bfill-opacity%3A1%3Bstroke%3A%23ffffff%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9-5%22%20cx%3D%224.1999998%22%20cy%3D%224.1999998%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E`, // lighten
					`data:image/svg+xml;utf8,%3C%3Fxml%20version%3D%221.0%22%20encoding%3D%22UTF-8%22%20standalone%3D%22no%22%3F%3E%3C!--%20Uploaded%20to%3A%20SVG%20Repo%2C%20www.svgrepo.com%2C%20Generator%3A%20SVG%20Repo%20Mixer%20Tools%20--%3E%3Csvg%20viewBox%3D%220%200%206.4%206.4%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20xmlns%3Asvg%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20id%3D%22layer2%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Anormal%3Bfill%3A%23666666%3Bfill-opacity%3A1%3Bstroke%3A%23000000%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9%22%20cx%3D%222.2%22%20cy%3D%222.2%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3Cg%20id%3D%22layer1%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Acolor-dodge%3Bfill%3A%230034ff%3Bfill-opacity%3A1%3Bstroke%3A%23ffffff%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9-5%22%20cx%3D%224.1999998%22%20cy%3D%224.1999998%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E`, // color-dodge
					`data:image/svg+xml;utf8,%3C%3Fxml%20version%3D%221.0%22%20encoding%3D%22UTF-8%22%20standalone%3D%22no%22%3F%3E%3C!--%20Uploaded%20to%3A%20SVG%20Repo%2C%20www.svgrepo.com%2C%20Generator%3A%20SVG%20Repo%20Mixer%20Tools%20--%3E%3Csvg%20viewBox%3D%220%200%206.4%206.4%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20xmlns%3Asvg%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20id%3D%22layer2%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Anormal%3Bfill%3A%23666666%3Bfill-opacity%3A1%3Bstroke%3A%23000000%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9%22%20cx%3D%222.2%22%20cy%3D%222.2%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3Cg%20id%3D%22layer1%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Acolor-burn%3Bfill%3A%230034ff%3Bfill-opacity%3A1%3Bstroke%3A%23ffffff%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9-5%22%20cx%3D%224.1999998%22%20cy%3D%224.1999998%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E`, // color-burn
					`data:image/svg+xml;utf8,%3C%3Fxml%20version%3D%221.0%22%20encoding%3D%22UTF-8%22%20standalone%3D%22no%22%3F%3E%3C!--%20Uploaded%20to%3A%20SVG%20Repo%2C%20www.svgrepo.com%2C%20Generator%3A%20SVG%20Repo%20Mixer%20Tools%20--%3E%3Csvg%20viewBox%3D%220%200%206.4%206.4%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20xmlns%3Asvg%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20id%3D%22layer2%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Anormal%3Bfill%3A%23ff0000%3Bfill-opacity%3A1%3Bstroke%3A%23000000%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9%22%20cx%3D%222.2%22%20cy%3D%222.2%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3Cg%20id%3D%22layer1%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Ahard-light%3Bfill%3A%230034ff%3Bfill-opacity%3A1%3Bstroke%3A%23ffffff%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9-5%22%20cx%3D%224.1999998%22%20cy%3D%224.1999998%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E`, // hard-light
					`data:image/svg+xml;utf8,%3C%3Fxml%20version%3D%221.0%22%20encoding%3D%22UTF-8%22%20standalone%3D%22no%22%3F%3E%3C!--%20Uploaded%20to%3A%20SVG%20Repo%2C%20www.svgrepo.com%2C%20Generator%3A%20SVG%20Repo%20Mixer%20Tools%20--%3E%3Csvg%20viewBox%3D%220%200%206.4%206.4%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20xmlns%3Asvg%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20id%3D%22layer2%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Anormal%3Bfill%3A%23ff2a2a%3Bfill-opacity%3A1%3Bstroke%3A%23000000%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9%22%20cx%3D%222.2%22%20cy%3D%222.2%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3Cg%20id%3D%22layer1%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Asoft-light%3Bfill%3A%230034ff%3Bfill-opacity%3A1%3Bstroke%3A%23ffffff%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9-5%22%20cx%3D%224.1999998%22%20cy%3D%224.1999998%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E`, // soft-light
					`data:image/svg+xml;utf8,%3C%3Fxml%20version%3D%221.0%22%20encoding%3D%22UTF-8%22%20standalone%3D%22no%22%3F%3E%3C!--%20Uploaded%20to%3A%20SVG%20Repo%2C%20www.svgrepo.com%2C%20Generator%3A%20SVG%20Repo%20Mixer%20Tools%20--%3E%3Csvg%20viewBox%3D%220%200%206.4%206.4%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20xmlns%3Asvg%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20id%3D%22layer2%22%3E%3Ccircle%20style%3D%22mix-blend-mode%3Anormal%3Bfill%3A%23ff0000%3Bfill-opacity%3A1%3Bstroke%3A%23000000%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9%22%20cx%3D%222.2%22%20cy%3D%222.2%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3Cg%20id%3D%22layer1%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Adifference%3Bfill%3A%230034ff%3Bfill-opacity%3A1%3Bstroke%3A%23ffffff%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9-5%22%20cx%3D%224.1999998%22%20cy%3D%224.1999998%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E`, // difference
					`data:image/svg+xml;utf8,%3C%3Fxml%20version%3D%221.0%22%20encoding%3D%22UTF-8%22%20standalone%3D%22no%22%3F%3E%3C!--%20Uploaded%20to%3A%20SVG%20Repo%2C%20www.svgrepo.com%2C%20Generator%3A%20SVG%20Repo%20Mixer%20Tools%20--%3E%3Csvg%20viewBox%3D%220%200%206.4%206.4%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20xmlns%3Asvg%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20id%3D%22layer2%22%3E%3Ccircle%20style%3D%22mix-blend-mode%3Anormal%3Bfill%3A%23ff0000%3Bfill-opacity%3A1%3Bstroke%3A%23000000%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9%22%20cx%3D%222.2%22%20cy%3D%222.2%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3Cg%20id%3D%22layer1%22%3E%3Ccircle%20style%3D%22opacity%3A0.655844%3Bmix-blend-mode%3Adifference%3Bfill%3A%230034ff%3Bfill-opacity%3A1%3Bstroke%3A%23ffffff%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9-5%22%20cx%3D%224.1999998%22%20cy%3D%224.1999998%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E`, // exclusion
					`data:image/svg+xml;utf8,%3C%3Fxml%20version%3D%221.0%22%20encoding%3D%22UTF-8%22%20standalone%3D%22no%22%3F%3E%3C!--%20Uploaded%20to%3A%20SVG%20Repo%2C%20www.svgrepo.com%2C%20Generator%3A%20SVG%20Repo%20Mixer%20Tools%20--%3E%3Csvg%20viewBox%3D%220%200%206.4%206.4%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20xmlns%3Asvg%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20id%3D%22layer2%22%3E%3Ccircle%20style%3D%22mix-blend-mode%3Amultiply%3Bfill%3A%23ff0000%3Bfill-opacity%3A1%3Bstroke%3A%23000000%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9%22%20cx%3D%222.2%22%20cy%3D%222.2%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3Cg%20id%3D%22layer1%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Ahue%3Bfill%3A%230034ff%3Bfill-opacity%3A1%3Bstroke%3A%23ffffff%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9-5%22%20cx%3D%224.1999998%22%20cy%3D%224.1999998%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E`, // hue
					`data:image/svg+xml;utf8,%3C%3Fxml%20version%3D%221.0%22%20encoding%3D%22UTF-8%22%20standalone%3D%22no%22%3F%3E%3C!--%20Uploaded%20to%3A%20SVG%20Repo%2C%20www.svgrepo.com%2C%20Generator%3A%20SVG%20Repo%20Mixer%20Tools%20--%3E%3Csvg%20viewBox%3D%220%200%206.4%206.4%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20xmlns%3Asvg%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20id%3D%22layer2%22%3E%3Ccircle%20style%3D%22mix-blend-mode%3Amultiply%3Bfill%3A%23ff0000%3Bfill-opacity%3A1%3Bstroke%3A%23000000%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9%22%20cx%3D%222.2%22%20cy%3D%222.2%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3Cg%20id%3D%22layer1%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Asaturation%3Bfill%3A%230034ff%3Bfill-opacity%3A1%3Bstroke%3A%23ffffff%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9-5%22%20cx%3D%224.1999998%22%20cy%3D%224.1999998%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E`, // saturation
					`data:image/svg+xml;utf8,%3C%3Fxml%20version%3D%221.0%22%20encoding%3D%22UTF-8%22%20standalone%3D%22no%22%3F%3E%3C!--%20Uploaded%20to%3A%20SVG%20Repo%2C%20www.svgrepo.com%2C%20Generator%3A%20SVG%20Repo%20Mixer%20Tools%20--%3E%3Csvg%20viewBox%3D%220%200%206.4%206.4%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20xmlns%3Asvg%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20id%3D%22layer2%22%3E%3Ccircle%20style%3D%22mix-blend-mode%3Anormal%3Bfill%3A%23ff0000%3Bfill-opacity%3A1%3Bstroke%3A%23000000%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9%22%20cx%3D%222.2%22%20cy%3D%222.2%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3Cg%20id%3D%22layer1%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Acolor%3Bfill%3A%230034ff%3Bfill-opacity%3A1%3Bstroke%3A%23ffffff%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9-5%22%20cx%3D%224.1999998%22%20cy%3D%224.1999998%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E`, // color
					`data:image/svg+xml;utf8,%3C%3Fxml%20version%3D%221.0%22%20encoding%3D%22UTF-8%22%20standalone%3D%22no%22%3F%3E%3C!--%20Uploaded%20to%3A%20SVG%20Repo%2C%20www.svgrepo.com%2C%20Generator%3A%20SVG%20Repo%20Mixer%20Tools%20--%3E%3Csvg%20viewBox%3D%220%200%206.4%206.4%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20xmlns%3Asvg%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20id%3D%22layer2%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Anormal%3Bfill%3A%23ff0000%3Bfill-opacity%3A1%3Bstroke%3A%23000000%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9%22%20cx%3D%222.2%22%20cy%3D%222.2%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3Cg%20id%3D%22layer1%22%3E%3Ccircle%20style%3D%22opacity%3A1%3Bmix-blend-mode%3Aluminosity%3Bfill%3A%230034ff%3Bfill-opacity%3A1%3Bstroke%3A%23ffffff%3Bstroke-width%3A0.4%3Bstroke-dasharray%3Anone%3Bstroke-opacity%3A1%22%20id%3D%22path9-5%22%20cx%3D%224.1999998%22%20cy%3D%224.1999998%22%20r%3D%222%22%20%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E`, // luminosity
				],
				init() {
					$(document).on('click', '#mk-blend-panel li', (e) => {
						const mode = $(e.currentTarget).data('mode');
						this.apply(mode);
					});
				},
				apply(mode) {
					const activeObject = window.maker.canvas.getActiveObject();
					if (!activeObject) return;
					activeObject.set('globalCompositeOperation', mode);
					window.maker.canvas.requestRenderAll();
					PicMixMakerExtension.utils.history();
					setTimeout(() => window.maker.updatePanel(), 0);
				},
				updatePanelState(firstObject) {
					const currentMode = firstObject.get('globalCompositeOperation') || 'source-over';
					$('.blend-mode-list li').removeClass('active');
					$(`.blend-mode-list li[data-mode="${currentMode}"]`).addClass('active');
				}
			},
			// ---- strength slider ----
			filterStrength: {
				value: 100,
				liveTimer: null,
				zeroed: new Map(),
				init() {
					const F = fabric.Image.filters;
					F.PfxStrength = fabric.util.createClass(F.BaseFilter, {
						type: 'PfxStrength',
						role: 'mix',
						amount: 1,
						applyTo2d(options) {
							const d = options.imageData.data, fs = PicMixMakerExtension.features.filterStrength;
							if (this.role === 'snap') return void (fs.saved = d.slice());
							const before = fs.saved, a = this.amount;
							fs.saved = null;
							if (!before || before.length !== d.length) return;
							for (let i = 0; i < d.length; i++) d[i] = before[i] + (d[i] - before[i]) * a;
						},
						isNeutralState() {
							return this.amount === 1 || !!(fabric.filterBackend && fabric.filterBackend.gl);
						},
						toObject() {
							return { type: this.type, role: this.role, amount: this.amount };
						}
					});
					F.PfxStrength.fromObject = F.BaseFilter.fromObject;
					this.$wrap = $(`<div id="pfx-strength-wrap"><div id="pfx-strength" class="pfx-grad-panel">
						<span class="pfx-grad-label">Strength</span>
						<input type="range" class="pfx-grad-slider" min="0" max="200" step="5" value="100">
						<button type="button" class="pfx-stack" title="Lock in this filter and add another">+</button>
					</div></div>`).appendTo('body');
					this.$wrap.find('.pfx-stack').on('click', (e) => {
						e.preventDefault();
						e.stopPropagation();
						this.stack();
					});
					const $in = this.$wrap.find('input');
					$in.on('input', () => {
						this.value = +$in.val();
						this.scheduleLive();
					});
					$in.on('change', () => this.release());
					$in.on('keydown', (e) => e.stopPropagation());
					document.addEventListener('click', (e) => {
						if (e.target && e.target.closest && e.target.closest('#pfx-strength-wrap')) return;
						setTimeout(() => this.refresh(), 120);
					});
					const relayout = PicMixMakerExtension.utils.debounce(() => this.position(), 60);
					window.addEventListener('resize', relayout);
				},
				effectOf(target) {
					return (target && target.filters || []).find(f => f && f.type !== 'PfxStrength' && window.maker.containEffectFilters(f));
				},
				waiting: new Set(),
				stack() {
					const list = this.targets(), $btn = this.$wrap.find('.pfx-stack');
					if (!list.length || $btn.prop('disabled')) return;
					const kinds = [['Outline', f => f.type === 'OutlineFilter'], ['Blur', f => f.type === 'StackBlurFilter' || f.type === 'Pixelate'], ['Duotone', f => f.isDuotone], ['Holo overlay', f => f.type === 'GradientOverlayFilter']];
					const on = kinds.filter(([, is]) => list.some(({ target }) => (target.filters || []).some(f => f && !window.maker.containEffectFilters(f) && is(f)))).map(([name]) => name);
					if (on.length && !confirm(`Warning: If you choose another filter with these settings active: ${on.join(', ')}\nYour settings will be baked into the image permanently.\nDo you wish to continue?`)) return;
					$btn.prop('disabled', true);
					clearTimeout(this.liveTimer);
					this.liveTimer = null;
					this.update(false);
					Promise.all(list.map(({ obj, target }) => this.bake(obj, target))).then(done => {
						$btn.prop('disabled', false);
						done.filter(Boolean).forEach(t => this.waiting.add(t));
						window.maker.canvas.requestRenderAll();
						if (typeof window.maker.updatePanel === 'function') window.maker.updatePanel();
						this.refresh();
					});
				},
				bake(obj, target, carve) {
					return new Promise(done => {
						const src = target._filteredEl || target._originalElement;
						if (!src || !src.width) return done(null);
						const c = fabric.util.createCanvasElement();
						c.width = src.width;
						c.height = src.height;
						c.getContext('2d').drawImage(src, 0, 0);
						if (carve) carve(c);
						const pic = new Image();
						pic.onerror = () => done(null);
						pic.onload = () => {
							if (!window.maker.canvas.getObjects().includes(obj)) return done(null);
							const infos = window.maker.stampInfos, info = Array.isArray(infos) && infos.find(i => i && i.element === target._originalElement);
							this.useElement(target, pic);
							if (info) {
								infos.push({ ...info, element: pic });
								if (target.stampId == null && info.id != null) target.stampId = info.id;
							}
							target.filters = [];
							target.pfxStrength = 1;
							delete target.pfxFor;
							this.zeroed.delete(target);
							target.pfxBaked = (target.pfxBaked || 0) + 1;
							PicMixMakerExtension.features.rainbow.redraw(obj, target);
							delete obj.__pictweax_thumb_cache;
							delete obj.__pfxThumb;
							PicMixMakerExtension.features.rainbow.saved(obj);
							done(target);
						};
						pic.src = c.toDataURL('image/png');
					});
				},
				useElement(target, el) {
					const old = target._originalElement, ow = old && (old.naturalWidth || old.width), oh = old && (old.naturalHeight || old.height);
					const sx = ow ? el.width / ow : 1, sy = oh ? el.height / oh : 1;
					if (target.removeTexture) {
						target.removeTexture(target.cacheKey);
						target.removeTexture(target.cacheKey + '_filtered');
					}
					target._originalElement = target._element = el;
					target._filteredEl = null;
					delete target._outlineBase;
					if (target.isType && target.isType('sprite')) {
						delete target.pfxPad;
						delete target.pfxSrc;
					} else if (Math.abs(sx - 1) > 0.001 || Math.abs(sy - 1) > 0.001) {
						const c = target.getCenterPoint();
						target.set({ width: target.width * sx, height: target.height * sy, cropX: (target.cropX || 0) * sx, cropY: (target.cropY || 0) * sy, scaleX: target.scaleX / sx, scaleY: target.scaleY / sy });
						target.setPositionByOrigin(c, 'center', 'center');
					}
					target.dirty = true;
				},
				targets() {
					return PicMixMakerExtension.features.rainbow.targets().filter(t => this.effectOf(t.target));
				},
				// keeps the pair hugging the filter
				sync(target) {
					const fs = target.filters || [], effect = this.effectOf(target);
					const clean = fs.filter(f => f && f.type !== 'PfxStrength');
					if (!effect) {
						target.pfxStrength = 1;
						target.filters = clean;
						return;
					}
					const e = fs.indexOf(effect), before = fs[e - 1], after = fs[e + 1];
					const hugging = before && before.role === 'snap' && after && after.role === 'mix';
					let amount = target.pfxFor === effect ? target.pfxStrength : hugging ? after.amount : 1;
					if (amount == null) amount = 1;
					target.pfxFor = effect;
					target.pfxStrength = amount;
					if (amount === 1) return void (target.filters = clean);
					const at = clean.indexOf(effect);
					clean.splice(at + 1, 0, new fabric.Image.filters.PfxStrength({ role: 'mix', amount }));
					clean.splice(at, 0, new fabric.Image.filters.PfxStrength({ role: 'snap', amount }));
					target.filters = clean;
				},
				scheduleLive() {
					if (this.liveTimer) return;
					const rainbow = PicMixMakerExtension.features.rainbow;
					const cost = this.targets().reduce((sum, { target }) => sum + (rainbow.redrawMs.get(target) || 0), 0);
					if (cost >= rainbow.HEAVY_MS) return;
					this.liveTimer = setTimeout(() => {
						this.liveTimer = null;
						this.update(false);
					}, Math.max(30, cost * 2));
				},
				release() {
					clearTimeout(this.liveTimer);
					this.liveTimer = null;
					this.update(true);
				},
				update(final) {
					const rainbow = PicMixMakerExtension.features.rainbow, amount = this.value / 100;
					let changed = false;
					this.targets().forEach(({ obj, target }) => {
						if (target.pfxStrength !== amount) {
							this.sync(target);
							target.pfxStrength = amount;
							this.sync(target);
							rainbow.redraw(obj, target);
							changed = true;
						}
						if (amount === 0) this.zeroed.set(target, obj);
						else this.zeroed.delete(target);
						if (final && changed) rainbow.saved(obj);
					});
					if (changed) window.maker.canvas.requestRenderAll();
				},
				refresh() {
					if (!this.$wrap) return;
					const open = ['mk-effects-panel', 'mk-cm-filters-panel'].some(id => {
						const el = document.getElementById(id);
						return el && el.offsetParent;
					});
					const here = new Set(PicMixMakerExtension.features.rainbow.targets().map(t => t.target));
					let dropped = false;
					this.zeroed.forEach((obj, target) => {
						if (open && here.has(target)) return;
						this.zeroed.delete(target);
						if (target.pfxStrength !== 0 || !this.effectOf(target) || !window.maker.canvas.getObjects().includes(obj)) return;
						target.filters = target.filters.filter(f => f && f.type !== 'PfxStrength' && !window.maker.containEffectFilters(f));
						target.pfxStrength = 1;
						delete target.pfxFor;
						PicMixMakerExtension.features.rainbow.redraw(obj, target);
						PicMixMakerExtension.features.rainbow.saved(obj);
						dropped = true;
					});
					if (dropped) {
						window.maker.canvas.requestRenderAll();
						return window.maker.updatePanel();
					}
					PicMixMakerExtension.features.rainbow.targets().forEach(({ target }) => this.sync(target));
					const list = this.targets(), gl = !!(fabric.filterBackend && fabric.filterBackend.gl);
					this.waiting.forEach(t => {
						if (!open || !here.has(t) || this.effectOf(t)) this.waiting.delete(t);
					});
					const choosing = open && !list.length && this.waiting.size > 0 && !gl;
					const show = (open && list.length > 0 && !gl) || choosing;
					const n = choosing ? Math.max(...[...this.waiting].map(t => t.pfxBaked || 1)) : 0;
					this.$wrap.find('#pfx-strength').toggleClass('pfx-choosing', choosing);
					this.$wrap.find('.pfx-grad-label').text(choosing ? `Choose ${['', 'a second', 'a third', 'a fourth', 'a fifth'][n] || 'another'} filter` : 'Strength');
					if (choosing) this.position();
					if (show && !choosing) {
						this.value = Math.round((list[0].target.pfxStrength != null ? list[0].target.pfxStrength : 1) * 100);
						this.$wrap.find('input').val(this.value);
						this.position();
					}
					this.$wrap.toggleClass('pfx-show', show);
				},
				position() {
					const app = document.getElementById('mk-app'), bar = document.getElementById('mk-context-panel') || app;
					if (!app || !bar) return;
					const big = document.documentElement.classList.contains('pfx-big');
					const a = app.getBoundingClientRect(), b = bar.getBoundingClientRect(), w = big ? 460 : 300, h = big ? 44 : 26;
					this.$wrap.css({ left: b.left + window.scrollX + b.width / 2 - w / 2, top: a.top + window.scrollY - h, width: w, height: h });
				},
				updatePanelState() {
					this.refresh();
				}
			},
			// PicMix own Duplicate rebuilds the pic from its own list which doesn't include PicTweax originally
			// NOW it does!!
			// PicMix text is a group of pieces none of the picture tools can work on cause its not a picture
            // NOW it is!!! (legacy legacy bug fix)
			// plus the color picker
			snapRotate: {
				init() {
					this.build();
					window.maker.canvas.on('object:rotating', (e) => this.snap(e.target));
					this.set(PicMixMakerExtension.settings.get('snapRotate'));
				},
				build(tries = 0) {
					const ink = document.getElementById('mk-ink-area'), panel = document.getElementById('mk-right-panel');
					if (!ink || !panel) return tries < 20 && setTimeout(() => this.build(tries + 1), 500);
					if (document.getElementById('pfx-snap-rotate')) return;
					this.$bar = $(`<label id="pfx-snap-rotate" title="Rotate in quarter turns: up, right, down and left"><span class="mk-toggle-switch pfx-mini-toggle"><input type="checkbox"><span class="mk-toggle-slider"></span></span><span>Snap Rotation</span></label>`).appendTo(panel);
					this.$bar.find('input').prop('checked', !!PicMixMakerExtension.settings.get('snapRotate')).on('change', (e) => PicMixMakerExtension.settings.set('snapRotate', e.target.checked));
					if (window.ResizeObserver) new ResizeObserver(() => this.place()).observe(panel);
					window.addEventListener('resize', () => setTimeout(() => this.place(), 50));
					[0, 300, 1500].forEach(ms => setTimeout(() => this.place(), ms));
					panel.addEventListener('click', () => setTimeout(() => this.place(), 50), true);
				},
				place() {
					const bar = this.$bar && this.$bar[0], ink = document.getElementById('mk-ink-area'), panel = document.getElementById('mk-right-panel');
					if (!bar || !ink || !panel || !bar.offsetParent || !ink.offsetWidth) return;
					const save = [...panel.querySelectorAll('a, button, li, div')].find(el => el !== bar && !bar.contains(el) && /^\s*save\s*$/i.test(el.textContent) && !el.contains(ink));
					const p = panel.getBoundingClientRect(), i = ink.getBoundingClientRect(), z = bar.getBoundingClientRect().width / (bar.offsetWidth || 1) || 1;
					const end = save ? save.getBoundingClientRect().top : p.bottom;
					const low = Math.max(i.bottom, ...[...ink.parentElement.querySelectorAll('*')].filter(el => el !== bar && !bar.contains(el) && el.offsetWidth).map(el => el.getBoundingClientRect()).filter(r => r.top >= i.top - 2 && r.bottom < end && r.left < i.right + 20 && r.right > i.left - 20).map(r => r.bottom));
					const b = bar.getBoundingClientRect(), x = (p.left + p.right - b.width) / 2, y = (low + end - b.height) / 2;
					bar.style.left = (parseFloat(bar.style.left) || 0) + (x - b.left) / z + 'px';
					bar.style.top = (parseFloat(bar.style.top) || 0) + (y - b.top) / z + 'px';
				},
				set(on) {
					this.on = !!on;
					fabric.Object.prototype.snapAngle = this.on ? 90 : 0;
					fabric.Object.prototype.snapThreshold = this.on ? 45.01 : null;
					if (this.$bar) this.$bar.find('input').prop('checked', this.on);
				},
				snap(t) {
					if (!this.on || !t) return;
					const a = ((t.angle % 360) + 360) % 360, to = Math.round(a / 90) * 90 % 360;
					if (Math.abs(a - to) < 0.01) return;
					const c = t.getCenterPoint();
					t.angle = to;
					t.setPositionByOrigin(c, 'center', 'center');
					t.setCoords();
				}
			},
			shadowHex: {
				init() {
					$(document).on('show.spectrum', (e) => {
						if (!this.isShadow(e.target)) return;
						this.settled();
						this.attach(e.target);
					});
					$(document).on('move.spectrum change', (e, color) => {
						if (!color || !color.toHexString || !this.isShadow(e.target)) return;
						this.settled();
						this.show(color.toHexString());
						if (e.type === 'change') this.letGo();
						else this.moved = color.toHexString();
					});
					$(document).on('hide.spectrum', (e) => this.isShadow(e.target) && this.letGo());
					['pointerup', 'mouseup', 'touchend'].forEach(t => document.addEventListener(t, () => setTimeout(() => this.letGo(), 0), true));
					const canvas = window.maker.canvas;
					['selection:created', 'selection:updated', 'selection:cleared'].forEach(evt => canvas.on(evt, () => [60, 250, 600].forEach(ms => setTimeout(() => this.onSelect(), ms))));
					['pointerdown', 'mousedown', 'touchstart', 'keydown', 'input'].forEach(t => document.addEventListener(t, (e) => this.arm(e, true), true));
					['pointerup', 'mouseup', 'touchend', 'keyup', 'change'].forEach(t => document.addEventListener(t, (e) => this.arm(e, false), true));
					$(document).on('input change', '#mk-shadow-blur-input', () => setTimeout(() => {
						this.onBlur();
						this.fakeSwatch();
					}, 0));
					canvas.on('after:render', () => {
						this.onBlur();
						this.fakeSwatch();
					});
					['click', 'resize'].forEach(t => window.addEventListener(t, () => setTimeout(() => this.fakeSwatch(), 0), true));
					['mousedown', 'pointerdown', 'mouseup', 'pointerup', 'click'].forEach(t => document.addEventListener(t, (e) => this.pickEvent(e), true));
					document.addEventListener('keydown', (e) => e.key === 'Escape' && this.stopPicking(), true);
				},
				isShadow(el) {
					const $in = this.input();
					return !!$in && $in[0] === el;
				},
				input() {
					const g = this.group(), found = g && [...g.querySelectorAll('input')].find(x => $(x).data('spectrum.id') != null);
					return found ? $(found) : null;
				},
				group() {
					const blur = document.getElementById('mk-shadow-blur-input');
					if (this.g && this.g.isConnected && this.g.contains(blur) && [...this.g.querySelectorAll('input')].some(x => $(x).data('spectrum.id') != null)) return this.g;
					this.g = null;
					for (let el = blur; el && el !== document.body; el = el.parentElement) {
						if ([...el.querySelectorAll('input')].some(x => $(x).data('spectrum.id') != null)) {
							this.g = el;
							return el;
						}
					}
					return null;
				},
				shadowless(obj) {
					if (!obj.shadow || !obj.shadow.blur) return true;
					const c = new fabric.Color(obj.shadow.color || '');
					return c.getAlpha() === 0;
				},
				bare(obj) {
					const blur = document.getElementById('mk-shadow-blur-input');
					return this.shadowless(obj) || (!!blur && blur.value !== '' && +blur.value === 0);
				},
				onSelect() {
					const obj = window.maker.canvas.getActiveObject(), $in = this.input();
					this.fakeSwatch();
					if (!obj || !$in) return;
					this.show($in.spectrum('get').toHexString());
				},
				arm(e, down) {
					const obj = window.maker.canvas.getActiveObject();
					if (!down) {
						if (this.held && obj && obj.__pfxShadowNew) obj.__pfxShadowNew = performance.now();
						this.held = false;
						return;
					}
					const blur = document.getElementById('mk-shadow-blur-input');
					if (!obj || !blur || e.target !== blur) return;
					if (!this.held && this.bare(obj)) obj.__pfxShadowNew = performance.now();
					this.held = true;
					if (obj.__pfxShadowNew) obj.__pfxShadowNew = performance.now();
				},
				settled() {
					const obj = window.maker.canvas.getActiveObject();
					if (obj) obj.__pfxShadowNew = false;
					this.held = false;
				},
				onBlur() {
					const obj = window.maker.canvas.getActiveObject();
					if (!obj || !obj.__pfxShadowNew || !obj.shadow || !obj.shadow.blur) return;
					if (!this.held && performance.now() - obj.__pfxShadowNew > 1500) {
						obj.__pfxShadowNew = false;
						return;
					}
					const last = PicMixMakerExtension.settings.get('shadowColor'), $in = this.input();
					if (!last) return;
					if (obj.shadow.color !== last) {
						obj.shadow.color = last;
						obj.dirty = true;
						window.maker.canvas.requestRenderAll();
					}
					if ($in && $in.spectrum('get').toHexString() !== last) $in.spectrum('set', last);
					this.show(last);
				},
				letGo() {
					if (!this.moved) return;
					const hex = this.moved;
					this.moved = null;
					this.remember(hex, true);
				},
				remember(hex, save) {
					const obj = window.maker.canvas.getActiveObject();
					if (obj) obj.__pfxShadowNew = false;
					this.moved = null;
					if (save && PicMixMakerExtension.settings.get('shadowColor') !== hex) PicMixMakerExtension.settings.set('shadowColor', hex);
					this.fakeSwatch();
				},
				fakeSwatch() {
					const obj = window.maker.canvas.getActiveObject(), last = PicMixMakerExtension.settings.get('shadowColor'), $in = this.input();
					const real = $in && $in.nextAll('.sp-replacer:not(.pfx-fake-swatch)')[0];
					if (!real || !obj || !last || !this.shadowless(obj) || !real.offsetParent) return this.fake && (this.fake.style.display = 'none');
					if (!this.fake || this.fake.previousElementSibling !== real) {
						if (this.fake) this.fake.remove();
						this.fake = real.cloneNode(true);
						[this.fake, ...this.fake.querySelectorAll('[id]')].forEach(el => el.removeAttribute('id'));
						this.fake.classList.remove('sp-active');
						this.fake.classList.add('pfx-fake-swatch');
						real.after(this.fake);
						this.fakeAt = '';
					}
					const at = [real.offsetLeft, real.offsetTop, real.offsetWidth, real.offsetHeight, last].join();
					this.fake.style.display = '';
					if (at === this.fakeAt) return;
					this.fakeAt = at;
					Object.assign(this.fake.style, { position: 'absolute', left: real.offsetLeft + 'px', top: real.offsetTop + 'px', width: real.offsetWidth + 'px', height: real.offsetHeight + 'px', boxSizing: 'border-box', margin: '0', pointerEvents: 'none' });
					const inner = this.fake.querySelector('.sp-preview-inner');
					if (inner) inner.style.backgroundColor = last;
				},
				show(hex) {
					if (this.$hex && document.activeElement !== this.$hex[0]) this.$hex.val(hex.replace('#', ''));
				},
				apply(hex, final) {
					const $in = this.input();
					if (!$in) return;
					$in.spectrum('set', hex);
					const color = $in.spectrum('get'), move = $in.spectrum('option', 'move'), change = $in.spectrum('option', 'change');
					if (typeof move === 'function') move.call($in[0], color);
					if (final && typeof change === 'function') change.call($in[0], color);
					if (!final) return;
					this.remember(color.toHexString(), true);
					if (this.$hex) this.$hex.val(color.toHexString().replace('#', ''));
				},
				// we reusing picmix own color picker lol
				pipette(done) {
					const own = { image: `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M19.4 4.6a2 2 0 0 0-2.8 0l-2.3 2.3-1-1-1.4 1.4 1 1-7.4 7.4V19h3.3l7.4-7.4 1 1 1.4-1.4-1-1 2.3-2.3a2 2 0 0 0 0-2.8z"/></svg>')}")`, size: 'contain' };
					if (this.look) return done(this.look);
					const el = [...document.querySelectorAll('#mk-right-panel *')].find(x => {
						const cs = getComputedStyle(x);
						return /pipette|picker|dropper/i.test(cs.backgroundImage + ' ' + (x.getAttribute('src') || '')) && !x.closest('.sp-replacer');
					});
					const cs = el && getComputedStyle(el), url = el && (el.getAttribute('src') ? el.src : (/url\(["']?(.*?)["']?\)/.exec(cs.backgroundImage) || [])[1]);
					if (!url) return done(this.look = own);
					const img = new Image();
					img.onerror = () => done(this.look = own);
					img.onload = () => {
						try {
							const k = 64 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1), w = Math.round((img.naturalWidth || 1) * Math.max(1, k)), h = Math.round((img.naturalHeight || 1) * Math.max(1, k)), c = document.createElement('canvas');
							c.width = w; c.height = h;
							const x = c.getContext('2d');
							x.drawImage(img, 0, 0, w, h);
							const d = x.getImageData(0, 0, w, h), px = d.data, count = new Map();
							let solid = 0;
							for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 250) {
								solid++;
								const k = (px[i] >> 4) << 8 | (px[i + 1] >> 4) << 4 | px[i + 2] >> 4;
								count.set(k, (count.get(k) || 0) + 1);
							}
							let bg = null;
							if (solid > w * h * 0.6) {
								let top = 0, n = 0;
								count.forEach((v, k) => {
									if (v > n) {
										n = v;
										top = k;
									}
								});
								const sum = [0, 0, 0];
								let m = 0;
								for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 250 && ((px[i] >> 4) << 8 | (px[i + 1] >> 4) << 4 | px[i + 2] >> 4) === top) {
									sum[0] += px[i]; sum[1] += px[i + 1]; sum[2] += px[i + 2]; m++;
								}
								bg = sum.map(v => v / m);
							}
							if (bg) {
								const dist = (i) => Math.hypot(px[i] - bg[0], px[i + 1] - bg[1], px[i + 2] - bg[2]);
								let far = 1;
								for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 250) far = Math.max(far, dist(i));
								for (let i = 0; i < px.length; i += 4) px[i + 3] = px[i + 3] * Math.min(1, dist(i) / (far * 0.5));
								x.putImageData(d, 0, 0);
							}
							let l = w, t = h, r = -1, b = -1;
							for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 25) {
								const pxX = (i / 4) % w, pxY = Math.floor(i / 4 / w);
								l = Math.min(l, pxX); r = Math.max(r, pxX); t = Math.min(t, pxY); b = Math.max(b, pxY);
							}
							if (r < 0) return done(this.look = own);
							const crop = document.createElement('canvas');
							crop.width = r - l + 1; crop.height = b - t + 1;
							crop.getContext('2d').drawImage(c, l, t, crop.width, crop.height, 0, 0, crop.width, crop.height);
							done(this.look = { image: `url("${crop.toDataURL()}")`, size: 'contain' });
						} catch (err) {
							done(this.look = own);
						}
					};
					img.src = url;
				},
				layout(box) {
					const $bar = box.find('.pfx-shadow-hex'), sq = box.find('.sp-color')[0], hue = box.find('.sp-hue')[0];
					if (!$bar.length || !sq || !hue || !sq.offsetWidth) return;
					const floats = box.children().filter((i, el) => el !== $bar[0] && el.offsetHeight && getComputedStyle(el).float !== 'none');
					floats.each((i, el) => {
						if (el.dataset.pfxMb == null) el.dataset.pfxMb = getComputedStyle(el).marginBottom;
						el.style.marginBottom = el.dataset.pfxMb;
					});
					const bs = getComputedStyle(box[0]), s = sq.getBoundingClientRect(), h = hue.getBoundingClientRect();
					const gap = Math.max(4, Math.round(box[0].getBoundingClientRect().right - parseFloat(bs.borderRightWidth) - h.right));
					const low = Math.max(...floats.find('*').toArray().map(el => el.offsetHeight ? el.getBoundingClientRect().bottom : 0));
					const extra = $bar[0].getBoundingClientRect().top - low - gap;
					floats.each((i, el) => {
						el.style.marginBottom = (parseFloat(el.dataset.pfxMb) - extra) + 'px';
					});
					const r = $bar[0].getBoundingClientRect();
					$bar.css({ paddingLeft: Math.max(0, s.left - r.left), paddingRight: Math.max(0, r.right - h.right), paddingBottom: gap });
				},
				attach(input) {
					const box = $(input).spectrum('container');
					if (!box || !box.length) return;
					if (box.find('.pfx-shadow-hex').length) {
						this.layout(box);
						return this.show($(input).spectrum('get').toHexString());
					}
					const $bar = $(`<div class="pfx-shadow-hex"><button type="button" class="pfx-shadow-pick" title="Pick a colour from your picture"></button><span>#</span><input type="text" maxlength="7" spellcheck="false" title="Shadow colour as a hex code"></div>`).appendTo(box);
					const inner = box.find('.sp-picker-container')[0];
					if (inner) {
						inner.style.setProperty('width', Math.round(parseFloat(getComputedStyle(inner).width) * 1.45) + 'px', 'important');
						$(input).spectrum('reflow');
					}
					const cs = getComputedStyle(box[0]);
					$bar.css({ marginLeft: -parseFloat(cs.paddingLeft), marginRight: -parseFloat(cs.paddingRight), marginBottom: -parseFloat(cs.paddingBottom) });
					this.layout(box);
					const pick = $bar.find('.pfx-shadow-pick')[0];
					this.pipette((look) => ['-webkit-mask', 'mask'].forEach(m => {
						pick.style.setProperty(m + '-image', look.image);
						pick.style.setProperty(m + '-size', look.size);
						pick.style.setProperty(m + '-position', 'center');
						pick.style.setProperty(m + '-repeat', 'no-repeat');
					}));
					this.$hex = $bar.find('input');
					this.$hex.on('input', () => {
						const v = this.$hex.val().trim().replace(/^#/, '');
						if (/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) this.apply('#' + v, false);
					}).on('change keydown', (e) => {
						if (e.type === 'keydown') {
							e.stopPropagation();
							if (e.key !== 'Enter') return;
						}
						const v = this.$hex.val().trim().replace(/^#/, '');
						if (/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) this.apply('#' + v, true);
					});
					$bar.find('.pfx-shadow-pick').on('click', (e) => {
						e.stopPropagation();
						this.picking ? this.stopPicking() : this.startPicking();
					});
					this.show($(input).spectrum('get').toHexString());
				},
				startPicking() {
					this.picking = true;
					document.body.classList.add('pfx-picking');
				},
				stopPicking() {
					this.picking = false;
					document.body.classList.remove('pfx-picking');
				},
				pickEvent(e) {
					if (!this.picking && !this.swallow) return;
					const canvas = window.maker.canvas, lower = canvas.lowerCanvasEl;
					if (e.target !== canvas.upperCanvasEl && e.target !== lower) return;
					e.preventDefault();
					e.stopImmediatePropagation();
					if (e.type === 'click') this.swallow = false;
					if (!this.picking || (e.type !== 'mousedown' && e.type !== 'pointerdown')) return;
					const r = lower.getBoundingClientRect();
					const x = Math.floor((e.clientX - r.left) * lower.width / r.width), y = Math.floor((e.clientY - r.top) * lower.height / r.height);
					const active = canvas._activeObject;
					canvas._activeObject = null;
					canvas.renderAll();
					let hex;
					try {
						const d = lower.getContext('2d').getImageData(x, y, 1, 1).data;
						hex = '#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join('');
					} catch (err) {}
					canvas._activeObject = active;
					canvas.renderAll();
					this.stopPicking();
					this.swallow = true;
					setTimeout(() => {
						this.swallow = false;
					}, 800);
					if (hex) this.apply(hex, true);
				}
			},
			stampInfoFallback: {
				init() {
					const maker = window.maker, own = maker && maker.getStampInfosFromElement;
					if (typeof own !== 'function') return;
					maker.getStampInfosFromElement = function(el) {
						const info = own.apply(this, arguments);
						if (info || !el || !Array.isArray(maker.stampInfos)) return info;
						const obj = maker.canvas.getObjects().find(o => o.type === 'image' && (o._originalElement === el || o._element === el));
						if (!obj) return info;
						const id = maker.util && typeof maker.util.getUnidId === 'function' ? maker.util.getUnidId() : 'pfx-' + Date.now();
						const made = { srcThumb: id, srcNormal: id, isAnimated: false, isSprite: false, isGif: false, width: el.naturalWidth || el.width, height: el.naturalHeight || el.height, element: el };
						maker.stampInfos.push(made);
						return made;
					};
				}
			},
			textToImage: {
				fresh: 0,
				init() {
					const canvas = window.maker.canvas;
					const own = window.maker.createText;
					if (typeof own === 'function') {
						const me = this;
						window.maker.createText = function() {
							me.fresh = Date.now() + 2000;
							return own.apply(this, arguments);
						};
					}
					canvas.on('object:added', (e) => {
						if (Date.now() > this.fresh || !this.isText(e && e.target)) return;
						this.fresh = 0;
						this.mark(e.target);
					});
					['text:editing:entered', 'text:changed'].forEach(evt => canvas.on(evt, (e) => this.mark(e && e.target)));
					canvas.on('text:editing:exited', (e) => {
						this.mark(e && e.target);
						this.later(() => canvas.getObjects());
					});
					const left = (e) => this.later(() => (e && e.deselected) || []);
					canvas.on('selection:cleared', left);
					canvas.on('selection:updated', left);
					let typing = false;
					setInterval(() => {
						const now = window.maker.currentTextEditObject;
						if (now) this.mark(now);
						if (typing && !now) this.later(() => canvas.getObjects());
						typing = !!now;
					}, 300);
				},
				mark(obj) {
					while (obj && obj.group) obj = obj.group;
					if (this.isText(obj) && PicMixMakerExtension.settings.get('textEnhance')) obj.__pfxWantFlat = true;
				},
				later(which, tries = 0) {
					setTimeout(() => {
						if (window.maker.currentTextEditObject || this.busy) return tries < 20 && this.later(which, tries + 1);
						this.sweep(which());
					}, 120);
				},
				isText(obj) {
					return !!obj && typeof window.maker.isTextObject === 'function' && window.maker.isTextObject(obj) && obj.type === 'group';
				},
				sweep(list) {
					if (!PicMixMakerExtension.settings.get('textEnhance')) return;
					const on = window.maker.canvas.getObjects();
					list.filter(o => this.isText(o) && o.__pfxWantFlat && on.includes(o) && !o.__pfxFlattening).forEach(o => this.flatten(o));
				},
				flatten(g) {
					const canvas = window.maker.canvas;
					const words = (typeof window.maker.getTextString === 'function' && window.maker.getTextString(g)) || ((g.getObjects('text')[0] || {}).text) || 'Text';
					if (!String(words).trim()) return;
					g.__pfxFlattening = true;
					const keep = { angle: g.angle, flipX: g.flipX, flipY: g.flipY };
					const scale = Math.min(Math.abs(g.scaleX), Math.abs(g.scaleY)) || 1;
					const multiplier = Math.max(1, Math.min(4, 1 / scale));
					const center = g.getCenterPoint();
					g.set({ angle: 0, flipX: false, flipY: false });
					let el;
					try {
						el = g.toCanvasElement({ multiplier, withoutShadow: true, enableRetinaScaling: false });
					} finally {
						g.set(keep);
						g.setCoords();
					}
					const pic = new Image();
					pic.onload = () => {
						if (!canvas.getObjects().includes(g) || window.maker.currentTextEditObject) {
							delete g.__pfxFlattening;
							return;
						}
						const img = new fabric.Image(pic, {
							originX: 'center', originY: 'center', left: center.x, top: center.y,
							scaleX: 1 / multiplier, scaleY: 1 / multiplier, angle: keep.angle, flipX: keep.flipX, flipY: keep.flipY,
							opacity: g.opacity, globalCompositeOperation: g.globalCompositeOperation, visible: g.visible,
							shadow: g.shadow ? new fabric.Shadow(g.shadow) : null
						});
						img.pfxText = String(words).replace(/\s+/g, ' ').trim();
						if (g.pfxLocked) img.pfxLocked = true;
						const clips = canvas.getObjects().filter(o => o._clippingSource === g);
						const wasActive = canvas.getActiveObjects().includes(g);
						const at = canvas.getObjects().indexOf(g);
						this.busy = true;
						try {
							if (g._clippingSource) {
								img._clippingSource = g._clippingSource;
								img.clipPath = g.clipPath;
							}
							canvas.remove(g);
							canvas.insertAt(img, at);
							clips.forEach(o => {
								o._clippingSource = img;
								PicMixMakerExtension.features.alphaClip.updateClipPath(o, img);
							});
							if (wasActive) canvas.setActiveObject(img);
						} finally {
							this.busy = false;
						}
						img.setCoords();
						canvas.requestRenderAll();
						PicMixMakerExtension.utils.history();
						if (typeof window.maker.updatePanel === 'function') window.maker.updatePanel();
					};
					pic.src = el.toDataURL('image/png');
				}
			},
			keepOnDuplicate: {
				pending: null,
				init() {
					document.addEventListener('click', (e) => {
						const li = e.target && e.target.closest && e.target.closest('#mk-context-actions-list li');
						if (li && this.isDuplicateButton(li)) this.remember();
					}, true);
					window.maker.canvas.on('object:added', (e) => this.onAdded(e.target));
					['selection:created', 'selection:updated'].forEach(evt => window.maker.canvas.on(evt, () => this.reselect()));
				},
				swaps: new WeakMap(),
				reselect() {
					const canvas = window.maker.canvas, picked = canvas.getActiveObjects();
					if (!picked.some(o => this.swaps.has(o))) return;
					const now = picked.map(o => this.swaps.get(o) || o).filter(o => canvas.getObjects().includes(o));
					canvas.discardActiveObject();
					if (now.length) canvas.setActiveObject(now.length > 1 ? new fabric.ActiveSelection(now, { canvas }) : now[0]);
					canvas.requestRenderAll();
				},
				// "Duplicate", "Duplicar", "Dupliquer", "Duplizieren"... more yet to be seen...
				isDuplicateButton(li) {
					return /dupli/i.test(li.id || '') || /dupli/i.test(li.getAttribute('title') || '') || /^\s*dupli/i.test(li.textContent || '');
				},
				signature(obj) {
					try {
						if (window.maker.isTextObject && window.maker.isTextObject(obj)) {
							const t = obj.getObjects && obj.getObjects('text')[0];
							return 'text|' + (t ? t.text : '');
						}
						const id = typeof window.maker.getStampIdFromObject === 'function' ? window.maker.getStampIdFromObject(obj) : '';
						const el = obj._originalElement || (obj.getElement && obj.getElement());
						return obj.type + '|' + (id || (el && el.src) || '');
					} catch (err) {
						return (obj && obj.type) + '|';
					}
				},
				OURS: /^(OutlineFilter|GradientOverlayFilter|StackBlurFilter|PfxStrength)$/,
				// padded gifs have no address so let's fix that here
				showOriginal(obj) {
					if (!obj.isType || !obj.isType('sprite') || !obj.pfxPad) return;
					const base = obj._outlineBase, orig = base && base.tagName === 'IMG' ? base : obj.pfxSrc ? Object.assign(new Image(), { src: obj.pfxSrc }) : null;
					if (!orig) return;
					const keep = obj._originalElement;
					obj._originalElement = orig;
					setTimeout(() => {
						if (obj._originalElement === orig) obj._originalElement = keep;
					}, 0);
				},
				remember() {
					const canvas = window.maker.canvas;
					const active = canvas.getActiveObject();
					if (!active) return;
					const objs = active.type === 'activeSelection' ? active.getObjects() : [active];
					const gifs = objs.filter(o => o.type === 'sprite' && o._originalElement).map(o => ({ obj: o, real: o._originalElement }));
					objs.forEach(obj => this.showOriginal(obj));
					gifs.forEach(g => g.el = g.obj._originalElement);
					this.places = { list: objs.map(o => ({ obj: o, sig: this.signature(o), type: o.type })), until: Date.now() + 3000 };
					this.gifs = gifs.length ? { list: gifs, until: Date.now() + 3000 } : null;
					if (gifs.length) this.quiet();
					this.holdClips(objs);
					const cutters = objs.filter(o => o._pfxCutter);
					this.cutters = cutters.length ? { list: cutters.map(o => ({ sig: this.signature(o), type: o.type, opacity: o._pfxOpacity == null ? 1 : o._pfxOpacity })), until: Date.now() + 3000 } : null;
					const rainbow = PicMixMakerExtension.features.rainbow;
					const sources = objs.map(obj => {
						const target = PicMixMakerExtension.utils.target(obj);
						const grad = rainbow.findFilter(target);
						return {
							sig: this.signature(obj),
							type: obj.type,
							blend: obj.globalCompositeOperation || 'source-over',
							grad: grad ? grad.toObject() : null,
							strength: target && target.pfxStrength != null ? target.pfxStrength : 1,
							refilter: obj.type === 'sprite' && !!(target && (target.filters || []).some(Boolean)),
							ours: !!(target && (target.filters || []).some(f => f && this.OURS.test(f.type))),
							baked: target && target.pfxBaked ? { el: target._originalElement, n: target.pfxBaked, sw: target.spriteWidth, sh: target.spriteHeight, w: target.width, h: target.height } : null
						};
					}).filter(s => s.blend !== 'source-over' || s.grad || s.strength !== 1 || s.refilter || s.ours || s.baked);
					if (!sources.length) return;
					this.pending = { sources, until: Date.now() + 3000 };
				},
				// PicMix errors on clipped sticker(legacy pictweax bug)
				holdClips(objs) {
					const clipped = objs.filter(o => o.clipPath && (o._clippingSource || o._pfxMask));
					if (!clipped.length) return;
					this.releaseClips();
					clipped.forEach(o => {
						o._pfxHeldClip = o.clipPath;
						o.clipPath = null;
					});
					this.held = clipped.map(o => ({ obj: o, src: o._clippingSource, cutters: (o._pfxCutters || []).slice(), sig: this.signature(o) }));
					this.heldTimer = setTimeout(() => this.releaseClips(), 3000);
				},
				releaseClips() {
					clearTimeout(this.heldTimer);
					(this.held || []).forEach(({ obj }) => {
						if (obj._pfxHeldClip && !obj.clipPath) obj.clipPath = obj._pfxHeldClip;
						delete obj._pfxHeldClip;
					});
					this.held = null;
					window.maker.canvas.requestRenderAll();
				},
				keepName(obj, src) {
					if (!(obj.type === 'image' || obj.type === 'sprite') || obj.type !== src.type) return;
					const layers = PicMixMakerExtension.features.layerEditor, plain = /^(Animated )?Stamp$/;
					if (src.pfxText && !obj.pfxText) obj.pfxText = src.pfxText;
					if (src.stampId != null && obj.stampId == null) obj.stampId = src.stampId;
					const name = layers.getObjectName(src);
					if (!plain.test(name) && plain.test(layers.getObjectName(obj))) obj.pfxStampName = name;
				},
				findGif(obj) {
					const gifs = this.gifs;
					if (!gifs || !obj || obj.__pfxTwin || obj.__pfxPlain || !(obj.type === 'image' || obj.type === 'sprite') || Date.now() > gifs.until) return -1;
					const el = obj._originalElement, same = (a) => a === el || (a && el && a.src && a.src === el.src);
					return gifs.list.findIndex(g => g.obj !== obj && (same(g.el) || same(g.real)));
				},
				quiet() {
					const proto = fabric.Image.prototype;
					if (this._loud) return;
					const loud = this._loud = proto.applyFilters, me = this;
					const hush = proto.applyFilters = function() {
						if (!this.canvas && me.findGif(this) >= 0) return this;
						return loud.apply(this, arguments);
					};
					this._hush = hush;
					clearTimeout(this._quietTimer);
					this._quietTimer = setTimeout(() => this.unquiet(), 3100);
				},
				unquiet() {
					clearTimeout(this._quietTimer);
					if (!this._loud) return;
					if (fabric.Image.prototype.applyFilters === this._hush) fabric.Image.prototype.applyFilters = this._loud;
					this._loud = this._hush = null;
				},
				onAdded(obj) {
					const gi = this.findGif(obj);
					if (gi >= 0) {
						const gifs = this.gifs, g = gifs.list.splice(gi, 1)[0];
						if (!gifs.list.length) {
							this.gifs = null;
							this.unquiet();
						}
						obj.render = () => {};
						obj.hasBorders = obj.hasControls = false;
						return queueMicrotask(() => this.respawn(obj, g));
					}
					const put = this.places;
					if (put && obj && Date.now() < put.until) {
						let i = put.list.findIndex(x => x.obj !== obj && x.sig === this.signature(obj));
						if (i < 0 && put.list.length === 1 && put.list[0].obj !== obj && put.list[0].type === obj.type) i = 0;
						if (i >= 0) {
							const src = put.list.splice(i, 1)[0].obj;
							this.keepName(obj, src);
							setTimeout(() => {
								const canvas = window.maker.canvas, at = canvas.getObjects().indexOf(src);
								if (src.pfxFolder) obj.pfxFolder = src.pfxFolder;
								if (at >= 0 && canvas.getObjects().includes(obj)) canvas.moveTo(obj, at + 1);
								canvas.requestRenderAll();
							}, 0);
						}
						if (!put.list.length) this.places = null;
					}
					const cut = this.cutters;
					if (cut && obj && !obj._pfxCutter && obj.opacity === 0) {
						let i = Date.now() < cut.until ? cut.list.findIndex(c => c.sig === this.signature(obj)) : -1;
						if (i < 0 && Date.now() < cut.until && cut.list.length === 1 && cut.list[0].type === obj.type) i = 0;
						if (i >= 0) {
							obj.set('opacity', cut.list.splice(i, 1)[0].opacity);
							obj.evented = true;
						}
						if (!cut.list.length || Date.now() > cut.until) this.cutters = null;
					}
					if (this.held && obj) {
						let i = this.held.findIndex(h => h.sig === this.signature(obj) && h.obj !== obj);
						if (i < 0 && this.held.length === 1 && this.held[0].obj !== obj && this.held[0].obj.type === obj.type) i = 0;
						if (i >= 0) {
							const h = this.held.splice(i, 1)[0];
							if (h.obj._pfxHeldClip) h.obj.clipPath = h.obj._pfxHeldClip;
							delete h.obj._pfxHeldClip;
							const mask = PicMixMakerExtension.features.imageMask, cuts = h.cutters.filter(c => window.maker.canvas.getObjects().includes(c));
							if (cuts.length) mask.copyCutters(h.obj, obj, cuts);
							if (h.src && window.maker.canvas.getObjects().includes(h.src)) {
								obj._clippingSource = h.src;
								PicMixMakerExtension.features.alphaClip.updateClipPath(obj, h.src);
							}
							PicMixMakerExtension.features.imageMask.attach(h.obj);
							if (!this.held.length) this.releaseClips();
						}
					}
					const p = this.pending;
					if (!p || !obj) return;
					if (Date.now() > p.until) {
						this.pending = null;
						return;
					}
					const sig = this.signature(obj);
					let i = p.sources.findIndex(s => s.sig === sig);
					if (i < 0 && p.sources.length === 1 && p.sources[0].type === obj.type && (/\|$/.test(sig) || p.sources[0].baked)) i = 0;
					if (i < 0) return;
					const src = p.sources.splice(i, 1)[0];
					if (!p.sources.length) this.pending = null;
					this.copyOnto(obj, src);
					setTimeout(() => this.copyOnto(obj, src), 60);
					if (src.baked) [400, 900, 1600].forEach(ms => setTimeout(() => this.copyOnto(obj, src), ms));
					if (src.refilter && !obj.__pfxTwin) setTimeout(() => this.refilter(obj), 250);
				},
				twin(gif, el) {
					const own = Object.prototype.hasOwnProperty.call(gif, 'getSrc'), keep = gif.getSrc;
					gif.getSrc = () => '';
					let props;
					try {
						props = gif.toObject();
					} finally {
						if (own) gif.getSrc = keep;
						else delete gif.getSrc;
					}
					['src', 'type', 'filters', 'resizeFilter', 'clipPath', 'shadow'].forEach(k => delete props[k]);
					const copy = new fabric.Sprite(el, props);
					['pfxStrength', 'pfxPad', 'pfxSrc', 'pfxBaked', 'pfxStampName', '_outlineBase', 'pfxMotion', '__pfxMotionEl'].forEach(k => {
						if (gif[k] != null) copy[k] = gif[k];
					});
					const F = fabric.Image.filters;
					copy.filters = (gif.filters || []).map(f => f && F[f.type] && F[f.type].fromObject ? F[f.type].fromObject(f.toObject()) : f);
					copy.__pfxOwn = true;
					if (gif.pfxFor) copy.pfxFor = PicMixMakerExtension.features.filterStrength.effectOf(copy);
					const done = gif._element;
					if (done && done !== gif._originalElement && copy.filters.some(Boolean)) {
						const c = fabric.util.createCanvasElement();
						c.width = done.width;
						c.height = done.height;
						c.getContext('2d').drawImage(done, 0, 0);
						copy._element = copy._filteredEl = c;
						copy._filterScalingX = gif._filterScalingX;
						copy._filterScalingY = gif._filterScalingY;
					}
					copy.createSpriteImages();
					copy.lastFilters = JSON.stringify(copy.filters);
					copy.spriteIndex = Math.min(gif.spriteIndex || 0, copy.spriteImages.length - 1);
					copy.__pfxTwin = true;
					return copy;
				},
				respawn(flat, g) {
					const canvas = window.maker.canvas;
					if (!canvas.getObjects().includes(flat)) return;
					let copy = null;
					try {
						copy = this.twin(g.obj, g.real);
					} catch (err) {
						console.warn('[pictweax] duplicate fallback', err);
					}
					if (!copy) {
						delete flat.render;
						flat.hasBorders = flat.hasControls = true;
						flat.__pfxPlain = true;
						if ((flat.filters || []).length) flat.applyFilters();
						this.onAdded(flat);
						return canvas.requestRenderAll();
					}
					copy.set({ left: flat.left, top: flat.top, originX: flat.originX, originY: flat.originY, angle: flat.angle, scaleX: flat.scaleX, scaleY: flat.scaleY, flipX: flat.flipX, flipY: flat.flipY, opacity: flat.opacity, shadow: flat.shadow, globalCompositeOperation: g.obj.globalCompositeOperation });
					const shape = PicMixMakerExtension.features.outline.shapeOf(g.obj);
					if (shape) copy.clipPath = new fabric.Image(shape._originalElement || shape._element, { left: shape.left, top: shape.top, width: shape.width, height: shape.height, originX: shape.originX, originY: shape.originY, scaleX: shape.scaleX, scaleY: shape.scaleY, shapeIndex: shape.shapeIndex });
					const picked = canvas.getActiveObjects(), was = picked.includes(flat);
					if (was) canvas.discardActiveObject();
					const at = canvas.getObjects().indexOf(flat);
					this.swaps.set(flat, copy);
					canvas.remove(flat);
					canvas.insertAt(copy, Math.max(0, at));
					copy.setCoords();
					if (was) {
						const now = picked.filter(o => o !== flat && canvas.getObjects().includes(o)).concat(copy);
						canvas.setActiveObject(now.length > 1 ? new fabric.ActiveSelection(now, { canvas }) : copy);
					}
					canvas.requestRenderAll();
				},
				refilter(obj) {
					const target = PicMixMakerExtension.utils.target(obj);
					if (!target || !window.maker.canvas.getObjects().includes(obj) || !(target.filters || []).length) return;
					if (target.isType && target.isType('sprite')) PicMixMakerExtension.features.outline.padSprite(target);
					const kept = target.filters;
					target.filters = [];
					if (target.removeTexture) target.removeTexture(target.cacheKey);
					target.applyFilters();
					target.filters = kept;
					PicMixMakerExtension.features.rainbow.redraw(obj, target);
					window.maker.canvas.requestRenderAll();
				},
				copyOnto(obj, src) {
					const canvas = window.maker.canvas;
					if (!canvas.getObjects().includes(obj)) return;
					if (src.ours && !obj.__pfxOwn) {
						obj.__pfxOwn = true;
						const own = PicMixMakerExtension.utils.target(obj);
						if (own && own.filters) own.filters = own.filters.map(f => f && this.OURS.test(f.type) ? fabric.Image.filters[f.type].fromObject(f.toObject()) : f);
					}
					let changed = false;
					const own = src.baked && (PicMixMakerExtension.utils.target(obj));
					if (own) {
						const k = src.baked, sprite = !!(own.isType && own.isType('sprite') && k.sw && k.sh);
						const swap = own._originalElement !== k.el;
						const shape = sprite && (own.spriteWidth !== k.sw || own.spriteHeight !== k.sh || own.width !== k.w || own.height !== k.h || !(own.spriteImages || []).length);
						if (swap || shape) {
							const center = own.getCenterPoint();
							if (swap) PicMixMakerExtension.features.filterStrength.useElement(own, k.el);
							if (sprite) {
								own.set({ spriteWidth: k.sw, spriteHeight: k.sh, width: k.w, height: k.h });
								if (typeof own.createTmpCanvas === 'function') own.createTmpCanvas();
								if (!own.spriteImages) own.spriteImages = [];
								own.setPositionByOrigin(center, 'center', 'center');
								own.setCoords();
							}
							own.pfxBaked = k.n;
							PicMixMakerExtension.features.rainbow.redraw(obj, own);
							if (sprite && own.spriteIndex >= (own.spriteImages || []).length) own.spriteIndex = 0;
							changed = true;
						}
					}
					if ((obj.globalCompositeOperation || 'source-over') !== src.blend) {
						obj.set('globalCompositeOperation', src.blend);
						changed = true;
					}
					if (src.grad) {
						const target = PicMixMakerExtension.utils.target(obj);
						const rainbow = PicMixMakerExtension.features.rainbow;
						if (target && !rainbow.findFilter(target)) {
							const f = new fabric.Image.filters.GradientOverlayFilter(src.grad);
							const [tilesX, tilesY] = rainbow.tilesFor(target);
							f.tilesX = tilesX;
							f.tilesY = tilesY;
							target.filters = (target.filters || []).filter(Boolean);
							target.filters.push(f);
							rainbow.redraw(obj, target);
							changed = true;
						}
					}
					if (src.strength !== 1) {
						const target = PicMixMakerExtension.utils.target(obj);
						const fs = PicMixMakerExtension.features.filterStrength;
						if (target && fs.effectOf(target) && target.pfxStrength !== src.strength) {
							fs.sync(target);
							target.pfxStrength = src.strength;
							fs.sync(target);
							PicMixMakerExtension.features.rainbow.redraw(obj, target);
							changed = true;
						}
					}
					if (!changed) return;
					canvas.requestRenderAll();
					clearTimeout(this._historyTimer);
					this._historyTimer = setTimeout(() => {
						PicMixMakerExtension.utils.history();
						if (typeof window.maker.updatePanel === 'function') window.maker.updatePanel();
					}, 80);
				}
			},
			// PicMix encoding fix (legacy legacy bug)
			fixText: {
				CP: { '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89, 'Š': 0x8A, '‹': 0x8B, 'Œ': 0x8C, 'Ž': 0x8E, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, 'š': 0x9A, '›': 0x9B, 'œ': 0x9C, 'ž': 0x9E, 'Ÿ': 0x9F },
				init() {
					const cont = '[\\u0080-\\u00BF' + Object.keys(this.CP).join('') + ']';
					this.re = new RegExp('[\\u00C2-\\u00DF]' + cont + '|[\\u00E0-\\u00EF]' + cont + '{2}|[\\u00F0-\\u00F4]' + cont + '{3}', 'g');
					this.decoder = new TextDecoder('utf-8', { fatal: true });
					this.scan(document.body);
					new MutationObserver(list => list.forEach(m => {
						if (m.type === 'characterData') this.fix(m.target);
						else m.addedNodes.forEach(n => this.scan(n));
					})).observe(document.body, { childList: true, subtree: true, characterData: true });
				},
				scan(root) {
					if (root.nodeType === 3) return this.fix(root);
					if (root.nodeType !== 1) return;
					const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
					for (let n = w.nextNode(); n; n = w.nextNode()) this.fix(n);
				},
				fix(node) {
					const t = node.nodeValue;
					if (!t || !/[Â-ô]/.test(t) || /^(SCRIPT|STYLE|TEXTAREA)$/.test(node.parentNode && node.parentNode.nodeName)) return;
					const out = t.replace(this.re, junk => {
						try {
							return this.decoder.decode(Uint8Array.from(junk, ch => this.CP[ch] || ch.charCodeAt(0)));
						} catch (e) {
							return junk;
						}
					});
					if (out !== t) node.nodeValue = out;
				}
			},
			motion: {
				presets: [
					{ id: 'wobble', label: 'Wobble', delay: 25, frames: [{}, { angle: 14 }] },
					{ id: 'sway', label: 'Left to Right', delay: 25, frames: [{}, { angle: -14 }, {}, { angle: 14 }] }
				],
				MAX: 6,
				BLANK: { x: 0, y: 0, angle: 0, sx: 1, sy: 1 },
				ICON: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="6.6" y="6.6" width="10.8" height="10.8" rx="1.6" transform="rotate(14 12 12)" fill="none" stroke="currentColor" stroke-width="1.8"/><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M18.6 2.6a5.5 5.5 0 0 1 2.8 2.8"/><path d="M19.4 6.6a2.6 2.6 0 0 0-1.9-1.9"/><path d="M5.4 21.4a5.5 5.5 0 0 1-2.8-2.8"/><path d="M4.6 17.4a2.6 2.6 0 0 0 1.9 1.9"/></g></svg>',
				state: null,
				init() {
					const canvas = window.maker.canvas;
					this.$btn = $(`<button type="button" id="pfx-motion-btn" title="Animate" aria-label="Animate" hidden>${this.ICON}</button>`).appendTo('body').on('click', () => this.open());
					['selection:created', 'selection:updated', 'selection:cleared', 'object:removed', 'object:modified'].forEach(ev => canvas.on(ev, () => this.refresh()));
					window.addEventListener('resize', PicMixMakerExtension.utils.debounce(() => this.refresh(), 60));
					window.addEventListener('keydown', (e) => this.key(e), true);
					canvas.on('object:added', (e) => {
						const o = e && e.target;
						if (o && o.type === 'sprite' && !o.pfxFrozen && !o.animTimeout && (o.spriteImages || []).length > 1 && typeof o.play === 'function') o.play();
					});
				},
				clipped(o) {
					return !!(o.clipPath || o._pfxCutter || o._pfxMask || window.maker.canvas.getObjects().some(x => x._clippingSource === o));
				},
				able(o) {
					if (!o || this.state || o.isDrawingBackground || this.clipped(o)) return false;
					if (o.type === 'image') return !!o._originalElement && o.width > 0 && o.height > 0;
					return o.type === 'sprite' && !!o.pfxMotion && !!(o.__pfxMotionEl || o.pfxMotion.src);
				},
				refresh() {
					if (this.state) return this.stage.calcOffset();
					const o = window.maker.canvas.getActiveObject(), show = this.able(o);
					this.$btn[0].hidden = !show;
					if (show) this.place();
				},
				bar() {
					if (this.found && this.found.isConnected) return this.found;
					const tabs = Array.from(document.querySelectorAll('a, li, span, button, div')).filter(el => el.children.length <= 1 && /^\s*picmix maker\s*$/i.test(el.textContent));
					for (const tab of tabs) {
						for (let bar = tab; bar && bar !== document.body; bar = bar.parentElement) {
							if (/help|background/i.test(bar.textContent.replace(/picmix maker/i, ''))) return (this.found = bar);
						}
					}
					return null;
				},
				place() {
					const btn = this.$btn[0], undo = document.getElementById('pfx-undo');
					const near = undo && undo.offsetWidth ? undo : this.bar();
					if (!near) return;
					const r = near.getBoundingClientRect(), z = near === undo ? r.height / 40 || 1 : 1;
					btn.style.transform = z !== 1 ? `scale(${z})` : '';
					btn.style.left = r.left - (near === undo ? 6 : 10) * z - 40 * z + window.scrollX + 'px';
					btn.style.top = r.top + (r.height - 40 * z) / 2 + window.scrollY + 'px';
				},
				framesOf(preset) {
					return preset.frames.map(f => ({ ...this.BLANK, ...f }));
				},
				copy(frames) {
					return frames.map(f => ({ ...f }));
				},
				box(frames, w, h) {
					const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
					frames.forEach(f => {
						const a = f.angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
						[[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([i, j]) => {
							const px = i * w / 2 * f.sx, py = j * h / 2 * f.sy, x = f.x + px * c - py * s, y = f.y + px * s + py * c;
							if (x < b.minX) b.minX = x;
							if (x > b.maxX) b.maxX = x;
							if (y < b.minY) b.minY = y;
							if (y > b.maxY) b.maxY = y;
						});
					});
					return b;
				},
				draw(ctx, el, w, h, f, k, ox, oy) {
					ctx.setTransform(k, 0, 0, k, ox + f.x * k, oy + f.y * k);
					ctx.rotate(f.angle * Math.PI / 180);
					ctx.scale(f.sx, f.sy);
					ctx.drawImage(el, -w / 2, -h / 2, w, h);
					ctx.setTransform(1, 0, 0, 1, 0, 0);
				},
				open() {
					const obj = window.maker.canvas.getActiveObject();
					if (!this.able(obj)) return;
					const rec = obj.type === 'sprite' ? obj.pfxMotion : null;
					if (rec && !obj.__pfxMotionEl) {
						if (this.loading) return;
						this.loading = true;
						const img = new Image();
						img.crossOrigin = 'anonymous';
						img.onload = () => {
							this.loading = false;
							obj.__pfxMotionEl = img;
							if (window.maker.canvas.getActiveObject() === obj) this.open();
						};
						img.onerror = () => {
							this.loading = false;
							rec.src = null;
							this.refresh();
						};
						img.src = rec.src;
						return;
					}
					const el = rec ? obj.__pfxMotionEl : obj._originalElement, w = rec ? rec.w : obj.width, h = rec ? rec.h : obj.height;
					const preset = this.presets.find(p => p.id === (rec && rec.preset)) || this.presets[0];
					const m = Math.min(1, 512 / Math.max(w, h)), work = fabric.util.createCanvasElement();
					work.width = Math.max(1, Math.round(w * m));
					work.height = Math.max(1, Math.round(h * m));
					work.getContext('2d').drawImage(el, 0, 0, work.width, work.height);
					this.state = {
						obj, el, w, h, work, preset, cur: 0, past: [], future: [],
						frames: rec ? rec.frames.map(f => ({ ...this.BLANK, ...f })) : this.framesOf(preset),
						delay: rec ? rec.delay : preset.delay,
						playing: true,
						base: rec ? fabric.util.multiplyTransformMatrices(obj.calcTransformMatrix(), [rec.k, 0, 0, rec.k, rec.o[0], rec.o[1]]) : obj.calcTransformMatrix()
					};
					this.$btn[0].hidden = true;
					this.build();
					this.show();
				},
				build() {
					if (this.$box) return;
					this.$shade = $('<div id="pfx-motion-shade" hidden></div>').appendTo('body');
					this.$box = $(`<div id="pfx-motion" class="pfx-grad-panel" role="dialog" aria-label="Animate" hidden>
						<div class="pfx-motion-top"><div class="pfx-motion-undo"></div><div class="pfx-motion-tabs" role="tablist"></div></div>
						<div class="pfx-motion-head"><div class="pfx-motion-presets"></div></div>
						<div class="pfx-motion-stage"><canvas></canvas></div>
						<div class="pfx-motion-side"><canvas class="pfx-motion-view"></canvas><label class="pfx-motion-speed"><span class="pfx-grad-label">Speed</span><input type="range" class="pfx-grad-slider" min="2" max="100" step="1"></label></div>
						<div class="pfx-motion-foot"><button type="button" class="pfx-motion-play">Preview</button><button type="button" class="pfx-motion-apply">Apply</button><button type="button" class="pfx-motion-close">Close</button></div>
					</div>`).appendTo('body');
					const $b = this.$box;
					this.stage = new fabric.Canvas($b.find('.pfx-motion-stage canvas')[0], { selection: false, preserveObjectStacking: true });
					this.view = $b.find('.pfx-motion-view')[0];
					this.cache = [];
					this.stage.on('mouse:down', (e) => {
						if (this.state && e.target === this.item) this.before = this.copy(this.state.frames);
					});
					['object:moving', 'object:scaling', 'object:rotating', 'object:skewing'].forEach(ev => this.stage.on(ev, () => this.pull()));
					this.stage.on('object:modified', () => {
						this.pull();
						if (this.before) this.commit(this.before);
						this.before = null;
					});
					this.stage.on('selection:cleared', () => this.item && this.stage.setActiveObject(this.item));
					$b.find('.pfx-motion-stage')[0].addEventListener('pointerdown', () => this.stage.calcOffset(), true);
					$b.on('click', '.pfx-motion-tabs button[data-i]', (e) => this.pick(+e.currentTarget.dataset.i));
					$b.on('click', '.pfx-motion-add', () => this.addFrame());
					$b.on('click', '.pfx-motion-presets button', (e) => this.usePreset(e.currentTarget.dataset.id));
					$b.find('.pfx-motion-speed input').on('input', (e) => {
						if (this.state) this.state.delay = 102 - +e.target.value;
					});
					$b.find('.pfx-motion-play').on('click', () => {
						if (!this.state) return;
						this.state.playing = !this.state.playing;
						this.play();
					});
					$b.find('.pfx-motion-apply').on('click', () => this.apply());
					$b.find('.pfx-motion-close').on('click', () => this.close());
				},
				show() {
					const st = this.state, $b = this.$box, big = document.documentElement.classList.contains('pfx-big');
					this.S = big ? 440 : 360;
					this.V = big ? 240 : 200;
					this.stage.setDimensions({ width: this.S, height: this.S });
					const dpr = window.devicePixelRatio || 1;
					this.view.width = this.view.height = Math.round(this.V * dpr);
					this.view.style.width = this.view.style.height = this.V + 'px';
					$b.find('.pfx-motion-presets').html(this.presets.map(p => `<button type="button" data-id="${p.id}"></button>`).join('')).find('button').each((i, el) => { el.textContent = this.presets[i].label; });
					$b.find('.pfx-motion-speed input').val(102 - st.delay);
					this.fit = 0.55 * this.S / Math.max(st.w, st.h);
					this.scale = this.fit * st.w / st.work.width;
					this.item = this.ghost = null;
					this.stage.clear();
					const look = getComputedStyle(document.documentElement), ink = (look.getPropertyValue('--pfx-accent') || look.getPropertyValue('--pfx-text')).trim() || '#4fa3ff';
					this.ghost = new fabric.Image(st.work, { originX: 'center', originY: 'center', selectable: false, evented: false, opacity: 0.3 });
					this.item = new fabric.Image(st.work, { originX: 'center', originY: 'center', centeredRotation: true, borderColor: ink, cornerColor: ink, transparentCorners: false, cornerSize: big ? 16 : 11 });
					this.stage.add(this.ghost, this.item);
					this.stage.setActiveObject(this.item);
					this.$shade[0].hidden = false;
					$b[0].hidden = false;
					this.stage.calcOffset();
					window.pfxUndoScope = {
						name: 'motion',
						host: $b.find('.pfx-motion-undo')[0],
						undo: () => this.step(-1),
						redo: () => this.step(1),
						canUndo: () => !!(this.state && this.state.past.length),
						canRedo: () => !!(this.state && this.state.future.length)
					};
					this.sync();
					this.play();
				},
				sync() {
					const st = this.state, n = st.frames.length;
					const $tabs = this.$box.find('.pfx-motion-tabs');
					if ($tabs.children('[data-i]').length !== n) $tabs.html(st.frames.map((f, i) => `<button type="button" role="tab" data-i="${i}">${i + 1}</button>`).join('') + '<button type="button" class="pfx-motion-add" title="Add a frame" aria-label="Add a frame">+</button>');
					$tabs.find('.pfx-motion-add')[0].hidden = n >= this.MAX;
					$tabs.children('[data-i]').each((i, el) => {
						el.classList.toggle('pfx-on', i === st.cur);
						el.setAttribute('aria-selected', i === st.cur ? 'true' : 'false');
					});
					this.$box.find('.pfx-motion-presets button').each((i, el) => {
						el.classList.toggle('pfx-on', el.dataset.id === st.preset.id);
					});
					this.put(this.item, st.frames[st.cur]);
					this.put(this.ghost, st.frames[(st.cur + n - 1) % n]);
					this.ghost.visible = n > 1;
					this.stage.requestRenderAll();
					this.dirty();
					window.dispatchEvent(new CustomEvent('pfx-undo-scope'));
				},
				put(img, f) {
					const c = this.S / 2;
					img.set({ left: c + f.x * this.fit, top: c + f.y * this.fit, angle: f.angle, scaleX: Math.abs(f.sx) * this.scale, scaleY: Math.abs(f.sy) * this.scale, flipX: f.sx < 0, flipY: f.sy < 0, skewX: 0, skewY: 0 });
					img.setCoords();
				},
				pull() {
					const st = this.state, o = this.item, c = this.S / 2, r = (v) => Math.round(v * 1000) / 1000;
					if (!st) return;
					st.frames[st.cur] = {
						x: r((o.left - c) / this.fit),
						y: r((o.top - c) / this.fit),
						angle: r(((o.angle % 360) + 540) % 360 - 180),
						sx: r(o.scaleX / this.scale * (o.flipX ? -1 : 1)),
						sy: r(o.scaleY / this.scale * (o.flipY ? -1 : 1))
					};
					this.dirty();
				},
				same(a, b) {
					return a.length === b.length && a.every((f, i) => Object.keys(this.BLANK).every(k => f[k] === b[i][k]));
				},
				commit(before, tag) {
					const st = this.state, top = st.past[st.past.length - 1], now = Date.now();
					if (this.same(before, st.frames)) return;
					if (tag && top && top.tag === tag && top.cur === st.cur && now - top.t < 700) {
						top.after = this.copy(st.frames);
						top.t = now;
					} else {
						st.past.push({ cur: st.cur, before, after: this.copy(st.frames), tag, t: now });
						if (st.past.length > 100) st.past.shift();
					}
					st.future = [];
					window.dispatchEvent(new CustomEvent('pfx-undo-scope'));
				},
				step(dir) {
					const st = this.state;
					if (!st) return;
					const from = dir < 0 ? st.past : st.future, to = dir < 0 ? st.future : st.past, e = from.pop();
					if (!e) return;
					to.push(e);
					st.frames = this.copy(dir < 0 ? e.before : e.after);
					st.cur = Math.min(e.cur, st.frames.length - 1);
					this.sync();
				},
				pick(i) {
					const st = this.state;
					if (!st || i === st.cur || !st.frames[i]) return;
					st.cur = i;
					this.sync();
				},
				addFrame() {
					const st = this.state;
					if (!st || st.frames.length >= this.MAX) return;
					const before = this.copy(st.frames);
					st.frames.push({ ...st.frames[st.frames.length - 1] });
					st.cur = st.frames.length - 1;
					this.commit(before);
					this.sync();
				},
				usePreset(id) {
					const st = this.state, preset = this.presets.find(p => p.id === id);
					if (!st || !preset || preset === st.preset) return;
					const before = this.copy(st.frames);
					st.preset = preset;
					st.frames = this.framesOf(preset);
					st.cur = 0;
					this.commit(before);
					this.sync();
				},
				nudge(dx, dy) {
					const st = this.state, f = st.frames[st.cur], before = this.copy(st.frames);
					f.x = Math.round((f.x + dx / this.fit) * 1000) / 1000;
					f.y = Math.round((f.y + dy / this.fit) * 1000) / 1000;
					this.put(this.item, f);
					this.stage.requestRenderAll();
					this.commit(before, 'nudge');
					this.dirty();
				},
				key(e) {
					if (!this.state) return;
					e.stopImmediatePropagation();
					if (e.ctrlKey || e.metaKey || e.altKey) {
						const k = e.key.toLowerCase();
						if (e.altKey || (k !== 'z' && k !== 'y')) return;
						e.preventDefault();
						return this.step(k === 'y' || e.shiftKey ? 1 : -1);
					}
					const t = e.target, typing = t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
					if (e.key === 'Escape') {
						e.preventDefault();
						return this.close();
					}
					if (typing || !/^Arrow(Left|Right|Up|Down)$/.test(e.key)) return;
					e.preventDefault();
					const d = e.shiftKey ? 10 : 1;
					this.nudge(e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0, e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0);
				},
				dirty() {
					if (this.raf) return;
					this.raf = requestAnimationFrame(() => {
						this.raf = 0;
						if (this.state) this.render();
					});
				},
				render() {
					const st = this.state, size = this.view.width, n = st.frames.length, b = this.box(st.frames, st.w, st.h);
					const k = Math.min((size - 8) / (b.maxX - b.minX || 1), (size - 8) / (b.maxY - b.minY || 1));
					const ox = size / 2 - (b.minX + b.maxX) / 2 * k, oy = size / 2 - (b.minY + b.maxY) / 2 * k;
					this.cache.length = Math.min(this.cache.length, n);
					for (let i = 0; i < n; i++) {
						const c = this.cache[i] || (this.cache[i] = fabric.util.createCanvasElement());
						if (c.width !== size) c.width = c.height = size;
						const ctx = c.getContext('2d');
						ctx.clearRect(0, 0, size, size);
						this.draw(ctx, st.work, st.w, st.h, st.frames[i], k, ox, oy);
					}
					this.frame(st.playing ? this.at || 0 : st.cur);
				},
				frame(i) {
					const ctx = this.view.getContext('2d'), c = this.cache[i];
					ctx.clearRect(0, 0, this.view.width, this.view.height);
					if (c) ctx.drawImage(c, 0, 0);
				},
				play() {
					const st = this.state;
					clearTimeout(this.timer);
					this.timer = null;
					if (!st) return;
					this.$box.find('.pfx-motion-play').toggleClass('pfx-on', st.playing).attr('aria-pressed', st.playing ? 'true' : 'false');
					if (!st.playing) return this.frame(st.cur);
					const tick = () => {
						if (!this.state || !this.state.playing) return;
						this.at = ((this.at || 0) + 1) % this.state.frames.length;
						this.frame(this.at);
						this.timer = setTimeout(tick, this.state.delay * 10);
					};
					this.timer = setTimeout(tick, st.delay * 10);
				},
				close() {
					const st = this.state;
					if (!st) return;
					clearTimeout(this.timer);
					cancelAnimationFrame(this.raf);
					this.raf = 0;
					this.state = null;
					this.before = null;
					this.item = this.ghost = null;
					this.stage.clear();
					st.work.width = st.work.height = 0;
					this.cache.forEach(c => { c.width = c.height = 0; });
					this.cache = [];
					this.$box[0].hidden = true;
					this.$shade[0].hidden = true;
					window.pfxUndoScope = null;
					window.dispatchEvent(new CustomEvent('pfx-undo-scope'));
					this.refresh();
				},
				bake(st) {
					const b = this.box(st.frames, st.w, st.h), n = st.frames.length, bw = b.maxX - b.minX, bh = b.maxY - b.minY;
					let k = (st.el.naturalWidth || st.el.width) / st.w;
					k *= Math.min(1, 16000 / (n * bw * k), 16000 / (bh * k), Math.sqrt(60e6 / (n * bw * bh * k * k)));
					const W = Math.ceil(bw * k) + 2, H = Math.ceil(bh * k) + 2, sheet = fabric.util.createCanvasElement(), ctx = sheet.getContext('2d');
					sheet.width = W * n;
					sheet.height = H;
					st.frames.forEach((f, i) => this.draw(ctx, st.el, st.w, st.h, f, k, i * W + 1 - b.minX * k, 1 - b.minY * k));
					return { sheet, W, H, k, c: [b.minX + (W / 2 - 1) / k, b.minY + (H / 2 - 1) / k], o: [1 - b.minX * k - W / 2, 1 - b.minY * k - H / 2] };
				},
				apply() {
					const st = this.state, canvas = window.maker.canvas;
					if (!st) return;
					this.close();
					if (!canvas.getObjects().includes(st.obj)) return;
					window.maker.setCanvasLoading(true);
					setTimeout(() => {
						try {
							this.swap(st);
						} catch (err) {
							console.error('pictweax: could not make that animation', err);
						} finally {
							window.maker.setCanvasLoading(false);
						}
					}, 30);
				},
				swap(st) {
					const canvas = window.maker.canvas, obj = st.obj, out = this.bake(st), n = st.frames.length;
					const T = fabric.util.qrDecompose(fabric.util.multiplyTransformMatrices(st.base, [1 / out.k, 0, 0, 1 / out.k, out.c[0], out.c[1]]));
					const sprite = new fabric.Sprite(out.sheet, { spriteWidth: out.W, spriteHeight: out.H, width: out.W, height: out.H, frameTimes: Array(n).fill(st.delay), angle: T.angle, scaleX: T.scaleX, scaleY: T.scaleY, skewX: T.skewX, skewY: 0, opacity: obj.opacity, globalCompositeOperation: obj.globalCompositeOperation, visible: obj.visible });
					if (!(sprite.spriteImages || []).length && typeof sprite.createSpriteImages === 'function') sprite.createSpriteImages();
					sprite.setPositionByOrigin(new fabric.Point(T.translateX, T.translateY), 'center', 'center');
					['stampId', 'pfxName', 'pfxFolder', 'pfxStampName', 'pfxStrength'].forEach(k => {
						if (obj[k] != null) sprite[k] = obj[k];
					});
					if (obj.shadow) sprite.shadow = new fabric.Shadow(obj.shadow.toObject ? obj.shadow.toObject() : obj.shadow);
					const F = fabric.Image.filters, rec = obj.pfxMotion, src = rec ? rec.src : obj.getSrc && obj.getSrc();
					sprite.filters = (obj.filters || []).map(f => f && F[f.type] && F[f.type].fromObject ? F[f.type].fromObject(f.toObject()) : f).filter(Boolean);
					if (obj.pfxFor) sprite.pfxFor = PicMixMakerExtension.features.filterStrength.effectOf(sprite);
					if (sprite.filters.length) sprite.applyFilters();
					sprite.pfxMotion = { preset: st.preset.id, frames: this.copy(st.frames), delay: st.delay, w: st.w, h: st.h, k: out.k, o: out.o, src: /^https?:/i.test(src || '') ? src : null };
					sprite.__pfxMotionEl = st.el;
					const at = canvas.getObjects().indexOf(obj);
					canvas.discardActiveObject();
					canvas.remove(obj);
					canvas.insertAt(sprite, at);
					canvas.setActiveObject(sprite);
					if (typeof sprite.play === 'function') sprite.play();
					canvas.requestRenderAll();
					PicMixMakerExtension.utils.history();
				}
			},
			gifSpeed: {
				init() {
					this.$box = $(`<div id="pfx-speed" class="pfx-grad-panel" hidden><span class="pfx-grad-label">Speed:</span><input type="range" class="pfx-grad-slider" min="-120" max="120" step="1" value="0"></div>`).appendTo('body');
					const $in = this.$box.find('input'), pos = () => {
						const v = +$in.val();
						return Math.abs(v) <= 3 ? 0 : v;
					};
					$in.on('input', () => this.apply(pos(), false));
					$in.on('change', () => this.apply(pos(), true));
					$in.on('keydown', (e) => e.stopPropagation());
					this.commit = PicMixMakerExtension.utils.debounce(() => typeof window.maker.pushHistory === 'function' && window.maker.pushHistory(), 400);
					const canvas = window.maker.canvas;
					['selection:created', 'selection:updated', 'selection:cleared', 'object:removed', 'object:added'].forEach(ev => canvas.on(ev, () => this.refresh()));
					window.addEventListener('resize', PicMixMakerExtension.utils.debounce(() => this.refresh(), 60));
				},
				speedOf(v) {
					return Math.pow(2, v / 40);
				},
				gifs() {
					return window.maker.canvas.getActiveObjects().filter(o => o && o.type === 'sprite' && (o.spriteImages || []).length > 1);
				},
				own(o) {
					return Array.isArray(o.pfxBaseTimes) ? o.pfxBaseTimes : Array.isArray(o.frameTimes) && o.frameTimes.length ? o.frameTimes : Array(o.spriteImages.length).fill(10);
				},
				apply(pos, done) {
					const list = this.gifs();
					if (!list.length) return;
					const still = pos <= -120, speed = Math.max(0.125, Math.min(8, this.speedOf(pos)));
					list.forEach(o => {
						if (still) {
							if (o.pfxFrozen) return;
							o.pfxFrozen = true;
							clearTimeout(o.animTimeout);
							o.animTimeout = null;
							o.spriteIndex = 0;
							o.dirty = true;
							return;
						}
						const thawed = !!o.pfxFrozen;
						delete o.pfxFrozen;
						const base = this.own(o).slice();
						if (Math.abs(speed - 1) < 0.005) {
							o.frameTimes = base;
							delete o.pfxBaseTimes;
							delete o.pfxSpeed;
						} else {
							o.pfxBaseTimes = base;
							o.frameTimes = base.map(t => Math.max(2, Math.round((t > 1 ? t : 10) / speed)));
							o.pfxSpeed = speed;
						}
						if (thawed || (done && o.animTimeout)) {
							clearTimeout(o.animTimeout);
							o.play();
						}
					});
					this.show(list[0]);
					window.maker.canvas.requestRenderAll();
					if (done) this.commit();
				},
				show(o) {
					this.$box.find('input').val(o.pfxFrozen ? -120 : Math.round(40 * Math.log2(o.pfxSpeed || 1)));
				},
				refresh() {
					const list = this.gifs(), fav = PicMixMakerExtension.features.favorites;
					this.$box.prop('hidden', !list.length);
					if (!list.length) return;
					this.show(list[0]);
					const panel = fav.getStampPanel ? fav.getStampPanel() : null, wrap = window.maker.canvas.wrapperEl, sx = window.scrollX, sy = window.scrollY, h = this.$box.outerHeight() || 22;
					let left, width, r;
					if (panel) {
						r = panel.getBoundingClientRect();
						const tabW = (fav.$tab && fav.$tab.outerWidth()) || 22, tabLeft = Math.max(sx + 2, r.left + sx - tabW - 4);
						left = Math.max(sx + 8, tabLeft - 246);
						width = 240;
					} else if (wrap) {
						r = wrap.getBoundingClientRect();
						width = Math.min(240, r.width);
						left = r.right + sx - width;
					} else return this.$box.prop('hidden', true);
					let top = r.bottom + sy + 8;
					if (top + h > sy + window.innerHeight - 4) top = r.bottom + sy - h;
					this.$box.css({ left, top, width });
				}
			},
			// when PicMix blurs we blur too. conga line
			matchBlur: {
				OURS: '#pictweax-fav-drawer, #pictweax-fav-tab, #pictweax-layers-panel, #pfx-eye-btn, #pfx-strength-wrap, #pfx-speed',
				baseline: null,
				current: '',
				init() {
					let queued = false, cooling = false, pending = false, tail = null;
					const run = () => {
						queued = false;
						cooling = true;
						this.check();
						setTimeout(() => {
							cooling = false;
							if (pending) {
								pending = false;
								schedule();
							}
						}, 150);
						clearTimeout(tail);
						tail = setTimeout(() => this.check(), 450);
					};
					const schedule = () => {
						if (cooling) {
							pending = true;
							return;
						}
						if (!queued) {
							queued = true;
							requestAnimationFrame(run);
						}
					};
					setTimeout(() => {
						this.baseline = this.findBlurs();
						new MutationObserver((list) => {
							if (list.some(m => !this.isOurs(m.target))) schedule();
						}).observe(document.body, { attributes: true, attributeFilter: ['class', 'style'], childList: true, subtree: true });
					}, 1500);
				},
				isOurs(el) {
					return !!(el && el.nodeType === 1 && el.closest && el.closest(this.OURS));
				},
				findBlurs() {
					const found = new Map();
					const look = (el) => {
						if (!el || el.nodeType !== 1 || found.has(el) || el === document.documentElement || this.isOurs(el)) return;
						const cs = getComputedStyle(el);
						for (const v of [cs.filter, cs.backdropFilter, cs.webkitBackdropFilter]) {
							const m = v && /blur\(([^)]+)\)/.exec(v);
							if (m && parseFloat(m[1]) > 0) {
								found.set(el, m[1]);
								return;
							}
						}
					};
					const wrap = window.maker.canvas.wrapperEl;
					for (let el = wrap; el; el = el.parentElement) look(el);
					const box = (document.querySelector('#mk-container') || document.querySelector('#mk-app') || wrap).getBoundingClientRect();
					[[0.5, 0.5], [0.2, 0.2], [0.8, 0.8], [0.2, 0.8], [0.8, 0.2]].forEach(([fx, fy]) => {
						const x = box.left + box.width * fx, y = box.top + box.height * fy;
						if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return;
						document.elementsFromPoint(x, y).forEach(el => {
							for (let a = el; a && a !== document.body; a = a.parentElement) look(a);
						});
					});
					return found;
				},
				check() {
					if (!this.baseline) return;
					let amount = '';
					this.findBlurs().forEach((v, el) => {
						if (!amount && this.baseline.get(el) !== v) amount = v;
					});
					if (amount === this.current) return;
					this.current = amount;
					document.documentElement.style.setProperty('--pfx-page-blur', amount || '0px');
					$('body').toggleClass('pfx-page-blurred', !!amount);
					if (amount) console.info(`[pictweax] PicMix blurred the maker (${amount}): blurring the favorites drawer and Layers panel to match.`);
				}
			},
			theme: {
				current: null,
				init() {
					setTimeout(() => this.apply(), 1500);
					window.addEventListener('load', () => this.apply());
				},
				choice(key = 'panelColor') {
					const v = PicMixMakerExtension.settings.get(key);
					return v && v !== 'auto' && this.parse(v) ? v : 'auto';
				},
				apply(preview) {
					const pick = (preview && preview.bg) || this.choice();
					const ink = (preview && preview.ink) || this.choice('panelInk');
					const line = (preview && preview.line) || this.choice('panelLine'), lineRgb = line === 'auto' ? null : this.parse(line);
					if (pick === 'auto') this.paintSite(false);
					const rgb = this.parse(pick === 'auto' ? this.detect() : pick) || [28, 29, 33, 1];
					const inkRgb = ink === 'auto' ? null : this.parse(ink);
					const root = document.documentElement.style;
					const vars = this.derive(rgb, inkRgb, lineRgb);
					this.currentLine = this.hex(this.parse(vars['--pfx-border']));
					const star = (preview && preview.star) || this.choice('starColor');
					if (star === 'auto') root.removeProperty('--pfx-used');
					else root.setProperty('--pfx-used', star);
					const accent = (preview && preview.accent) || this.choice('accentColor');
					if (accent === 'auto') root.removeProperty('--pfx-accent');
					else root.setProperty('--pfx-accent', accent);
					document.documentElement.classList.toggle('pfx-accent', accent !== 'auto');
					Object.entries(vars).forEach(([k, v]) => root.setProperty(k, v));
					this.current = this.hex(rgb);
					this.currentInk = this.hex(this.parse(vars['--pfx-text']));
					this.inkFilter(inkRgb, rgb, this.parse(vars['--pfx-text']));
					this.inkRgb = inkRgb;
					document.documentElement.classList.toggle('pfx-ink', !!inkRgb);
					this.bgRgb = rgb;
					const light = vars['--pfx-text'] === 'rgb(29, 29, 31)' || vars['--pfx-text'] === 'rgb(0, 0, 0)';
					if (pick !== 'auto') this.paintSite(true, inkRgb ? 'ink' : light ? 'none' : 'flip');
					if (!preview) {
						this.flipSaved = this.flipNow;
						this.syncSetting();
						PFX_cookie('pfxTheme', encodeURIComponent(this.choice() + ',' + this.choice('panelInk') + ',' + this.choice('panelLine') + ',' + this.choice('starColor')));
					}
				},
				// new filter per color bc Firefox rendering shenanigans abound
				inkFilter(ink, bg, text) {
					const row = i => {
						const c = ink[i] / 255, d = bg[i] / 255 - c;
						return `${d * 0.2126} ${d * 0.7152} ${d * 0.0722} 0 ${c}`;
					};
					const values = ink ? `${row(0)} ${row(1)} ${row(2)} 0 0 0 1 0` : '';
					const flat = text ? `0 0 0 0 ${text[0] / 255} 0 0 0 0 ${text[1] / 255} 0 0 0 0 ${text[2] / 255} 0 0 0 1 0` : '';
					if (values + '|' + flat === this.inkValues) return;
					this.inkValues = values + '|' + flat;
					this.inkN = (this.inkN || 0) + 1;
					const id = 'pfx-ink-' + this.inkN, fid = 'pfx-flat-' + this.inkN;
					const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
					svg.setAttribute('width', '0');
					svg.setAttribute('height', '0');
					svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
					svg.innerHTML = (values ? `<filter id="${id}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${values}"/></filter>` : '') + (flat ? `<filter id="${fid}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${flat}"/></filter>` : '');
					svg.classList.add('pfx-ink-svg');
					const old = [...document.querySelectorAll('svg.pfx-ink-svg')];
					document.body.appendChild(svg);
					if (values) document.documentElement.style.setProperty('--pfx-ink-filter', `url(#${id})`);
					if (flat) document.documentElement.style.setProperty('--pfx-flat-filter', `url(#${fid})`);
					old.forEach(o => o.remove());
				},
				SITE: ['pfx-page-bg', 'pfx-search-pill', 'pfx-search-field', 'pfx-box', 'pfx-box-img', 'pfx-box-text', 'pfx-box-icon', 'pfx-box-icon-ink', 'pfx-box-l1', 'pfx-box-l2', 'pfx-box-flat', 'pfx-line', 'pfx-icon-before', 'pfx-icon-after', 'pfx-icon-before-ink', 'pfx-icon-after-ink', 'pfx-glyph-before', 'pfx-glyph-after', 'pfx-flat', 'pfx-rule'],
				SKIP: '.pfx-ink-svg, .pfx-seen-star, #mk-canvas-loading, #pfx-strength-wrap, #pfx-speed, #pictweax-fav-drawer, #pictweax-fav-tab, #pictweax-layers-panel, #pfx-eye-btn, #mk-local-fav-bar, .pfx-grad-panel, .mk-dialog, .canvas-container, canvas, #mk-ink-area, #mk-stamps-list img, #mk-stamps-list video, .stamp-favorite-button, .sp-preview, .sp-thumb-el, [data-pfx-pill]',
				paintSite(on, mode) {
					const doc = document.documentElement;
					if (!on) {
						if (this.siteObserver) this.siteObserver.disconnect();
						this.siteObserver = null;
						if (doc.classList.contains('pfx-site')) {
							document.querySelectorAll('[data-pfx]').forEach(el => el.removeAttribute('data-pfx'));
							document.querySelectorAll('[data-pfx-shadow]').forEach(el => {
								el.style.removeProperty('box-shadow');
								delete el.dataset.pfxShadow;
							});
							doc.classList.remove('pfx-site', 'pfx-site-dark', 'pfx-site-ink');
						}
						this.mode = 'none';
						this.recolorIcons();
						this.recolorEls = new Map();
						this.seen = new WeakSet();
						return;
					}
					if (!this.panelOrig) this.panelOrig = this.parse(this.detect());
					doc.classList.add('pfx-site');
					this.mode = mode || 'none';
					doc.classList.toggle('pfx-site-dark', this.mode === 'flip');
					doc.classList.toggle('pfx-site-ink', this.mode === 'ink');
					const app = document.getElementById('app-container') || document.getElementById('mk-app');
					this.paintPage(app);
					this.paintMaker(document.body);
					// firefox nonsense 3
					const bar = document.getElementById('mk-context-panel'), face = bar && bar.querySelector('.flip-box-front, .flip-box-back');
					if (face) {
						this.mark(bar, 'pfx-flip-bg');
						bar.style.borderRadius = getComputedStyle(face).borderTopLeftRadius;
						this.watchFlip(bar);
					}
					this.recolorIcons();
					if (!this.hoverWatch) {
						this.hoverWatch = true;
						document.addEventListener('mouseover', e => {
							this.hoverCheck(e.target);
							setTimeout(() => this.hoverCheck(e.target), 250);
						}, true);
						new MutationObserver(list => list.forEach(m => this.inlineHover(m.target, m.oldValue))).observe(document.body, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['style'] });
					}
					if (!this.siteObserver) {
						this.siteObserver = new MutationObserver(list => {
							if (!doc.classList.contains('pfx-site')) return;
							const fresh = [];
							list.forEach(m => {
								if (m.target.nodeType === 1) this.recheckIcons(m.target);
								if (m.type === 'attributes') {
									const el = m.target;
									if (el.nodeType === 1 && this.site && /^(TR|TD|TH)$/.test(el.tagName)) [el, ...el.querySelectorAll('td, th')].forEach(r => (r.dataset.pfxRowBg != null || this.newRow(r)) && this.lightRow(r));
									if (el.nodeType === 1 && !el.hasAttribute('data-pfx') && !(el.closest && el.closest(this.SKIP)) && this.seen) {
										const kids = el.querySelectorAll('*');
										[el, ...(kids.length <= 60 ? kids : [])].forEach(k => {
											this.seen.delete(k);
											fresh.push(k);
										});
									}
									return;
								}
								m.addedNodes.forEach(n => {
									if (n.nodeType !== 1 || (n.closest && n.closest(this.SKIP))) return;
									fresh.push(n, ...n.querySelectorAll('*'));
								});
							});
							if (!fresh.length) return;
							this.paintMaker(document.body, fresh);
							this.recolorIcons();
						});
						this.siteObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
					}
				},
				hoverCheck(el) {
					if (!document.documentElement.classList.contains('pfx-site') || !el || el.nodeType !== 1 || el.closest(this.SKIP)) return;
					const found = [], light = (x) => {
						if (x.style && x.style.backgroundColor) return false;
						const c = this.solid(x);
						return !!c && this.neutral(c);
					};
					for (let a = el, i = 0; a && a !== document.documentElement && i < 5; a = a.parentElement, i++) {
						if (this.has(a, 'pfx-box') || this.has(a, 'pfx-box-img')) break;
						if (!this.has(a, 'pfx-hover') && light(a)) found.push(a);
					}
					if (!found.length || !el.closest('[data-pfx~="pfx-box"], [data-pfx~="pfx-box-img"]')) return;
					found.forEach(f => {
						this.mark(f, 'pfx-hover');
						const kin = f.parentElement && [...f.parentElement.children].filter(k => k !== f);
						if (kin && kin.length && kin.every(light)) this.mark(f.parentElement, 'pfx-hover-kids');
					});
				},
				rgbOf(v) {
					if (!this.colorCtx) this.colorCtx = document.createElement('canvas').getContext('2d');
					if (/var\(/.test(v)) {
						if (!this.probe) this.probe = document.createElement('i');
						this.probe.style.cssText = 'display:none;background-color:' + v;
						document.documentElement.appendChild(this.probe);
						v = getComputedStyle(this.probe).backgroundColor;
						this.probe.remove();
					}
					this.colorCtx.fillStyle = 'rgba(0, 0, 0, 0)';
					this.colorCtx.fillStyle = v;
					const f = this.colorCtx.fillStyle;
					return f[0] === '#' ? this.parse(f) : this.parse(f.replace(/^rgba?/, 'rgba'));
				},
				newRow(el) {
					const tr = el.closest('tr'), own = (x) => {
						const c = this.parse(x.dataset.pfxRowBg || x.dataset.pfxBg || getComputedStyle(x).backgroundColor);
						return !!c && c[3] >= 0.9 && this.neutral([c]);
					};
					if (!tr || el.tagName === 'TH' || tr.closest('thead') || tr.querySelector('th')) return false;
					return !!tr.parentElement && [...tr.parentElement.children].some(r => r !== tr && r.tagName === 'TR' && !own(r) && ![...r.cells].some(own));
				},
				lightRow(el) {
					if (el.dataset.pfxRowBg != null) {
						el.style.backgroundColor = el.dataset.pfxRowInline || '';
						delete el.dataset.pfxRowBg;
					}
					const bg = getComputedStyle(el).backgroundColor, c = this.parse(bg);
					if (!c || c[3] < 0.9 || !this.neutral([c])) return;
					el.dataset.pfxRowBg = bg;
					el.dataset.pfxRowInline = el.style.backgroundColor;
					el.style.setProperty('background-color', 'var(--pfx-lift)');
				},
				inlineHover(el, old) {
					if (!document.documentElement.classList.contains('pfx-site') || !el.style || el.closest(this.SKIP)) return;
					if (this.lit && this.lit.has(el)) return this.unlight(el);
					if (!el.style.backgroundColor || this.has(el, 'pfx-box') || this.has(el, 'pfx-box-img') || !el.closest('[data-pfx~="pfx-box"], [data-pfx~="pfx-box-img"]')) return;
					const c = this.rgbOf(el.style.backgroundColor);
					if (!c || c[3] < 0.5 || !this.neutral([c])) return;
					if (!this.lit) this.lit = new WeakMap();
					const was = document.createElement('i');
					was.setAttribute('style', old || '');
					this.lit.set(el, el.dataset.pfxRowBg != null ? '' : was.style.backgroundColor);
					delete el.dataset.pfxRowBg;
					el.addEventListener('mouseleave', () => [0, 80, 450, 1200].forEach(ms => setTimeout(() => this.unlight(el), ms)));
					this.unlight(el);
				},
				unlight(el) {
					const v = el.style.backgroundColor, ours = 'var(--pfx-lift)';
					if (!v) return;
					const c = this.rgbOf(v), mine = this.rgbOf(ours), same = c && mine && c.slice(0, 3).join() === mine.slice(0, 3).join();
					if (el.matches(':hover')) {
						if (c && c[3] >= 0.5 && this.neutral([c])) el.style.setProperty('background-color', ours);
					} else if (same || (c && c[3] >= 0.5 && this.neutral([c]))) el.style.backgroundColor = this.lit.get(el);
				},
				watchFlip(bar) {
					if (bar.dataset.pfxFlipWatch) return;
					bar.dataset.pfxFlipWatch = '1';
					const inner = bar.querySelector('.flip-box-inner') || bar;
					let timer;
					const land = () => {
						clearTimeout(timer);
						delete bar.dataset.pfxFlipping;
					};
					inner.addEventListener('transitionend', e => e.target === inner && land());
					new MutationObserver(() => {
						bar.dataset.pfxFlipping = '1';
						const cs = getComputedStyle(inner), secs = v => Math.max(0, ...v.split(',').map(x => parseFloat(x) * (/ms/.test(x) ? 0.001 : 1) || 0));
						clearTimeout(timer);
						timer = setTimeout(land, (secs(cs.transitionDuration) + secs(cs.transitionDelay)) * 1000 + 80);
					}).observe(bar, { attributes: true, attributeFilter: ['class'] });
				},
				solid(el) {
					const cs = getComputedStyle(el);
					if (/url\(/.test(cs.webkitMaskImage || cs.maskImage || '')) return null;
					const c = this.parse(cs.backgroundColor);
					if (c && c[3] >= 0.9) return [c];
					const img = cs.backgroundImage || '';
					if (img.includes('gradient') && !img.includes('url(')) {
						const stops = (img.match(/rgba?\([^)]*\)/g) || []).map(x => this.parse(x)).filter(Boolean);
						if (stops.length && stops.every(x => x[3] >= 0.9)) return stops;
					}
					return null;
				},
				lum: PFX_lum,
				neutral(colours) {
					const p = this.panelOrig;
					return colours.every(c => Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) <= 24 && (this.lum(c) >= 0.75 || (p && Math.abs(this.lum(c) - this.lum(p)) <= 0.06)));
				},
				paintPage(app) {
					if (!this.profile) [document.documentElement, document.body].forEach(el => this.mark(el, 'pfx-page-bg'));
					for (let el = app && app.parentElement; el && el !== document.body && !this.profile; el = el.parentElement) {
						if (this.solid(el)) this.mark(el, 'pfx-page-bg');
					}
					document.querySelectorAll('input[type="text"], input[type="search"], input:not([type])').forEach(inp => {
						if ((app && app.contains(inp)) || inp.closest(this.SKIP)) return;
						const r = inp.getBoundingClientRect();
						if (!r.width || r.top + scrollY > 160) return;
						this.mark(inp, 'pfx-search-field');
						for (let el = inp.parentElement, i = 0; el && i < 4; el = el.parentElement, i++) {
							if (!this.solid(el)) continue;
							if (el.getBoundingClientRect().width < innerWidth * 0.6) this.mark(el, 'pfx-search-pill');
							break;
						}
					});
				},
				mark(el, c) {
					const had = (el.getAttribute('data-pfx') || '').split(' ').filter(Boolean);
					if (!had.includes(c)) el.setAttribute('data-pfx', had.concat(c).join(' '));
				},
				has(el, c) {
					return (el.getAttribute('data-pfx') || '').split(' ').includes(c);
				},
				paintMaker(root, list) {
					if (!this.seen) this.seen = new WeakSet();
					if (!this.recolorEls) this.recolorEls = new Map();
					const painted = new Map();
					const isSolid = (el) => {
						if (painted.has(el)) return painted.get(el) !== null;
						if (this.has(el, 'pfx-box') || this.has(el, 'pfx-box-img') || el.closest('[data-pfx~="pfx-search-pill"]')) {
							painted.set(el, true);
							return true;
						}
						const c = this.solid(el);
						painted.set(el, c ? false : null);
						return !!c;
					};
					const owner = (el) => {
						for (let a = el; a && a !== document.documentElement; a = a.parentElement) {
							if (isSolid(a)) return painted.get(a) === true;
						}
						return false;
					};
					const ref = this.panelOrig ? this.lum(this.panelOrig) : 1;
					const all = (list || [root, ...root.querySelectorAll('*')]).filter(el => el.nodeType === 1 && !this.seen.has(el) && !(el.closest && el.closest(this.SKIP)));
					all.forEach(el => {
						const c = this.solid(el);
						if (!c || !this.neutral(c) || el.closest('[data-pfx~="pfx-search-pill"]')) return;
						if (this.site && /^(TR|TD|TH)$/.test(el.tagName) && this.newRow(el)) {
							this.lightRow(el);
							painted.set(el, true);
							return;
						}
						const cs = getComputedStyle(el);
						el.dataset.pfxBg = cs.backgroundColor;
						this.mark(el, /url\(/.test(cs.backgroundImage || '') ? 'pfx-box-img' : 'pfx-box');
						const d = Math.abs(this.lum(c[0]) - ref);
						if (d > 0.12) this.mark(el, 'pfx-box-l2');
						else if (d > 0.03) this.mark(el, 'pfx-box-l1');
						if (/inset/.test(cs.boxShadow || '')) this.mark(el, 'pfx-box-flat');
						painted.set(el, true);
					});
					const urlOf = v => {
						const m = /url\("((?:[^"\\]|\\.)*)"\)/.exec(v || '') || /url\(([^)"']+)\)/.exec(v || '');
						return m && m[1].replace(/\\(.)/g, '$1');
					};
					all.forEach(el => {
						this.seen.add(el);
						const box = this.has(el, 'pfx-box') || this.has(el, 'pfx-box-img');
						const cs = getComputedStyle(el);
						const bg = urlOf(cs.backgroundImage);
						if (bg && this.site && /\/stamp-bg\.png/i.test(bg)) this.mark(el, 'pfx-checker');
						if (!box && !owner(el)) {
							// thin grey dividers >:(
							const r = el.getBoundingClientRect(), w = r.width || parseFloat(cs.width), h = r.height || parseFloat(cs.height), f = this.parse(cs.backgroundColor);
							if (f && f[3] > 0.3 && (w <= 3 || h <= 3) && Math.max(f[0], f[1], f[2]) - Math.min(f[0], f[1], f[2]) <= 30 && this.lum(f) >= 0.4 && owner(el.parentElement || el)) this.mark(el, 'pfx-rule');
							return;
						}
						const tag = el.tagName.toLowerCase();
						this.lines(el, cs);
						['before', 'after'].forEach(w => {
							const ps = getComputedStyle(el, '::' + w), u = urlOf(ps.backgroundImage);
							if (u && this.small(null, u) && !this.brand(el, u)) this.iconKind(u).then(k => k && this.mark(el, 'pfx-icon-' + w + (k === 'mixed' ? '-ink' : '')));
							else if (!/^(none|normal|""|'')$/.test(ps.content) && ps.color !== cs.color && this.darkGrey(this.parse(ps.color) || [255, 255, 255])) this.mark(el, 'pfx-glyph-' + w);
						});
						if (tag === 'svg') {
							const shape = el.querySelector('path, circle, rect, polygon, ellipse, line');
							const sc = shape && getComputedStyle(shape);
							const fill = sc && this.parse(sc.fill === 'none' ? sc.stroke : sc.fill);
							if (fill && this.darkGrey(fill)) this.mark(el, 'pfx-box-icon');
							return;
						}
						if (el.closest('svg')) return;
						const mask = urlOf(cs.webkitMaskImage || cs.maskImage);
						if (!el.children.length && !el.textContent.trim() && el.closest('[data-pfx~="pfx-search-pill"]') && (mask || urlOf(cs.backgroundImage) || ['before', 'after'].some(w => !/^(none|normal|""|'')$/.test(getComputedStyle(el, '::' + w).content)))) {
							this.mark(el, 'pfx-flat');
							return;
						}
						const fill = this.parse(cs.backgroundColor);
						if (mask && fill && this.darkGrey(fill)) this.mark(el, 'pfx-box-icon');
						if (tag === 'img') {
							const u = el.currentSrc || el.src;
							if (u && this.small(el, u) && !this.brand(el, u)) this.iconKind(u).then(k => k && this.mark(el, k === 'mixed' ? 'pfx-box-icon-ink' : 'pfx-box-icon'));
						} else if (bg && tag !== 'select' && !this.brand(el, bg)) {
							const alone = !box && !el.textContent.trim() && !el.children.length;
							(alone ? Promise.resolve(this.small(el, bg)) : this.drawnSmall(el, cs, bg)).then(ok => ok && this.iconKind(bg)).then(k => {
								if (!k) return;
								if (alone) this.mark(el, k === 'mixed' ? 'pfx-box-icon-ink' : 'pfx-box-icon');
								else {
									this.recolorEls.set(el, { url: bg, kind: k });
									this.recolorIcons();
								}
							});
						}
						if (!box && tag !== 'img') this.mark(el, 'pfx-box-text');
					});
				},
				lines(el, cs) {
					const light = c => !!c && c[3] > 0.3 && Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) <= 30 && this.lum(c) >= 0.6;
					if (['Top', 'Right', 'Bottom', 'Left'].some(k => parseFloat(cs['border' + k + 'Width']) > 0 && light(this.parse(cs['border' + k + 'Color'])))) this.mark(el, 'pfx-line');
					const sh = cs.boxShadow;
					if (!sh || sh === 'none' || this.has(el, 'pfx-box-flat')) return;
					const fixed = sh.replace(/rgba?\([^)]*\)/g, m => light(this.parse(m)) ? 'var(--pfx-border)' : m);
					if (fixed !== sh) {
						el.style.setProperty('box-shadow', fixed, 'important');
						el.dataset.pfxShadow = '1';
					}
				},
				brand(el, u) {
					return /facebook|pinterest|twitter|instagram|tumblr|whatsapp|reddit|(^|[^a-z])fb([^a-z]|$)/i.test([u, el.className.baseVal ?? el.className, el.id, el.getAttribute('href'), el.parentElement && el.parentElement.className].join(' '));
				},
				drawnSmall(el, cs, u) {
					if (!this.site) return Promise.resolve(true);
					if (/\/output\//.test(u)) return Promise.resolve(false);
					const size = (cs.backgroundSize || 'auto').split(',')[0].trim().split(/\s+/);
					if (size.some(v => /px$/.test(v)) && size.every(v => /px$|^auto$/.test(v))) return Promise.resolve(size.every(v => v === 'auto' || parseFloat(v) <= 64));
					if (!size.every(v => v === 'auto')) return Promise.resolve(this.small(el, u));
					if (!this.sizeCache) this.sizeCache = new Map();
					if (!this.sizeCache.has(u)) this.sizeCache.set(u, new Promise(res => {
						const im = new Image();
						im.onload = () => res(im.naturalWidth <= 64 && im.naturalHeight <= 64);
						im.onerror = () => res(false);
						im.src = u;
					}));
					return this.sizeCache.get(u);
				},
				small(el, u) {
					if (!this.site) return true;
					if (/\/output\//.test(u)) return false;
					if (!el) return true;
					const r = el.getBoundingClientRect();
					return (r.width || +el.getAttribute('width') || 0) <= 64 && (r.height || +el.getAttribute('height') || 0) <= 64;
				},
				darkGrey(c) {
					return Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) <= 40 && (c[0] + c[1] + c[2]) / 3 < 110;
				},
				iconKind(url) {
					if (!this.iconCache) this.iconCache = new Map();
					if (!this.iconCache.has(url)) {
						const byName = /icon/i.test(url) && !/\.jpe?g(\?|#|$)/i.test(url);
						this.iconCache.set(url, new Promise(res => {
							const im = new Image();
							im.crossOrigin = 'anonymous';
							im.onload = () => {
								try {
									const c = document.createElement('canvas');
									c.width = c.height = 32;
									const x = c.getContext('2d');
									x.drawImage(im, 0, 0, 32, 32);
									const d = x.getImageData(0, 0, 32, 32).data;
									let n = 0, dark = 0, grey = 0;
									for (let i = 0; i < d.length; i += 4) {
										if (d[i + 3] < 100) continue;
										n++;
										const px = [d[i], d[i + 1], d[i + 2]];
										if (Math.max(...px) - Math.min(...px) <= 40) grey++;
										if (this.darkGrey(px)) dark++;
									}
									if (n <= 8 || (n >= 1024 * 0.9 && !byName) || grey / n < 0.9) return res(null);
									res(dark / n > 0.6 ? 'dark' : dark / n >= 0.04 ? 'mixed' : null);
								} catch (e) {
									res(byName ? 'dark' : null);
								}
							};
							im.onerror = () => res(byName ? 'dark' : null);
							im.src = url;
						}));
					}
					return this.iconCache.get(url);
				},
				flipSig(ink, bg) {
					return ink ? ink.join() + '|' + bg.join() : 'flip';
				},
				flipped(url, ink, bg) {
					if (!this.flipCache) this.flipCache = new Map();
					const sig = this.flipSig(ink, bg);
					if (!this.flipCache.has(sig)) {
						[...this.flipCache.keys()].forEach(k => k !== this.flipSaved && this.flipCache.delete(k));
						this.flipCache.set(sig, new Map());
					}
					const cache = this.flipCache.get(sig);
					if (!cache.has(url)) {
						cache.set(url, new Promise(res => {
							const im = new Image(), src = PFX_svgSized(url);
							im.crossOrigin = 'anonymous';
							im.onload = () => {
								try {
									let [w, h] = PFX_imgSize(im, src);
									w = w || 64;
									h = h || 64;
									const k = Math.min(1, 256 / Math.max(w, h));
									w = Math.max(1, Math.round(w * k));
									h = Math.max(1, Math.round(h * k));
									const c = document.createElement('canvas');
									c.width = w;
									c.height = h;
									const x = c.getContext('2d');
									x.drawImage(im, 0, 0, w, h);
									const img = x.getImageData(0, 0, w, h), d = img.data;
									for (let i = 0; i < d.length; i += 4) {
										if (ink) {
											const l = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
											for (let ch = 0; ch < 3; ch++) d[i + ch] = ink[ch] + (bg[ch] - ink[ch]) * l;
										} else {
											d[i] = 255 - d[i];
											d[i + 1] = 255 - d[i + 1];
											d[i + 2] = 255 - d[i + 2];
										}
									}
									x.putImageData(img, 0, 0);
									const png = c.toDataURL();
									if (!/^data:image\/svg|\.svg(\?|#|$)/i.test(url)) return res(png);
									const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><image width="${w}" height="${h}" href="${png}" xlink:href="${png}"/></svg>`;
									res('data:image/svg+xml;base64,' + btoa(svg));
								} catch (e) {
									res(null);
								}
							};
							im.onerror = () => res(null);
							im.src = src;
						}));
					}
					return cache.get(url);
				},
				recheckIcons(target) {
					if (!this.recolorEls || !this.recolorEls.size || target === document.body || target === document.documentElement) return;
					this.recolorEls.forEach((entry, el) => {
						if (el !== target && !target.contains(el)) return;
						const keep = el.style.getPropertyValue('background-image'), prio = el.style.getPropertyPriority('background-image');
						el.style.removeProperty('background-image');
						const v = getComputedStyle(el).backgroundImage, m = /url\("((?:[^"\\]|\\.)*)"\)/.exec(v) || /url\(([^)"']+)\)/.exec(v), url = m && m[1].replace(/\\(.)/g, '$1');
						if (keep) el.style.setProperty('background-image', keep, prio);
						if (!url || url === entry.url) return;
						entry.url = url;
						this.iconKind(url).then(k => {
							if (k) entry.kind = k;
							this.recolorIcons();
						});
					});
				},
				recolorIcons() {
					if (!this.recolorEls) return;
					const mode = this.mode, ink = mode === 'ink' ? this.inkRgb.slice(0, 3) : null, bg = ink ? this.bgRgb.slice(0, 3) : null, sig = this.flipSig(ink, bg);
					this.flipNow = sig;
					this.recolorEls.forEach(({ url, kind }, el) => {
						if (mode === 'none' || !mode || !el.isConnected || (kind === 'mixed' && mode !== 'ink')) {
							el.style.removeProperty('background-image');
							if (!el.isConnected) this.recolorEls.delete(el);
							return;
						}
						this.flipped(url, ink, bg).then(data => {
							const v = `url("${data}")`;
							if (data && this.flipNow === sig && this.mode === mode && this.recolorEls.has(el) && el.style.getPropertyValue('background-image') !== v) el.style.setProperty('background-image', v, 'important');
						});
					});
				},
				syncSetting() {
					if (typeof $ !== 'function') return;
					const auto = this.choice() === 'auto', inkAuto = this.choice('panelInk') === 'auto';
					$('#mk-panel-color-auto').prop('checked', auto);
					$('#mk-panel-color').prop('disabled', auto).val(this.current || '#1c1d21');
					$('#mk-panel-ink-auto').prop('checked', inkAuto);
					$('#mk-panel-ink').prop('disabled', inkAuto).val(this.currentInk || '#ececec');
					const lineAuto = this.choice('panelLine') === 'auto';
					$('#mk-panel-line-auto').prop('checked', lineAuto);
					$('#mk-panel-line').prop('disabled', lineAuto).val(this.currentLine || '#3b3c42');
					const starAuto = this.choice('starColor') === 'auto';
					$('#mk-star-color-auto').prop('checked', starAuto);
					$('#mk-star-color').prop('disabled', starAuto).val(starAuto ? '#ffd700' : this.choice('starColor'));
					const accentAuto = this.choice('accentColor') === 'auto';
					$('#mk-accent-color-auto').prop('checked', accentAuto);
					$('#mk-accent-color').prop('disabled', accentAuto).val(accentAuto ? '#e8a33c' : this.choice('accentColor'));
				},
				detect() {
					for (let el = document.getElementById('mk-stamps-list'); el && el !== document.documentElement; el = el.parentElement) {
						const bg = el.dataset.pfxBg || getComputedStyle(el).backgroundColor;
						const c = this.parse(bg);
						if (c && c[3] >= 0.9) return bg;
					}
					return '#1c1d21';
				},
				parse(str) {
					if (typeof str !== 'string') return null;
					const t = str.trim();
					let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(t);
					if (m) {
						const h = m[1].length === 3 ? m[1].replace(/./g, ch => ch + ch) : m[1];
						return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
					}
					m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/i.exec(t);
					if (!m) return null;
					let a = m[4] == null ? 1 : parseFloat(m[4]);
					if (m[5]) a /= 100;
					return [+m[1], +m[2], +m[3], a];
				},
				hex(c) {
					return '#' + c.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
				},
				mix(a, b, t) {
					return `rgb(${[0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t)).join(', ')})`;
				},
				tone(c, dl, boost = 1.04) {
					const [r, g, b] = c.slice(0, 3).map(v => v / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
					const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
					let h = !d ? 0 : max === r ? 60 * (((g - b) / d) % 6) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
					const grey = s < 0.05, s2 = grey ? s : Math.min(1, s * boost + 0.01), l2 = Math.max(0, Math.min(1, l + dl));
					if (!grey) {
						const turn = ((((dl > 0 ? 50 : 250) - h) % 360) + 540) % 360 - 180;
						h = (h + Math.sign(turn) * Math.min(Math.abs(turn), 6) + 360) % 360;
					}
					const k = (1 - Math.abs(2 * l2 - 1)) * s2, x = k * (1 - Math.abs((h / 60) % 2 - 1)), m = l2 - k / 2;
					const [r2, g2, b2] = h < 60 ? [k, x, 0] : h < 120 ? [x, k, 0] : h < 180 ? [0, k, x] : h < 240 ? [0, x, k] : h < 300 ? [x, 0, k] : [k, 0, x];
					return `rgb(${[r2, g2, b2].map(v => Math.round((v + m) * 255)).join(', ')})`;
				},
				isDark(c) {
					const lum = PFX_lum(c);
					return 1.05 / (lum + 0.05) >= (lum + 0.05) / 0.05;
				},
				derive(c, ink, line) {
					const lumOf = PFX_lum, contrast = PFX_contrast, lum = lumOf(c);
					const dark = this.isDark(c);
					let text = dark ? [236, 236, 236] : [29, 29, 31];
					if (contrast(lum, lumOf(text)) < 7) text = dark ? [255, 255, 255] : [0, 0, 0];
					if (ink) text = ink.slice(0, 3);
					const shade = (t) => {
						const usual = dark ? [255, 255, 255] : [0, 0, 0];
						const mixed = usual.map((v, i) => c[i] + (v - c[i]) * t);
						if (contrast(lumOf(mixed), lumOf(text)) >= 4.5) return this.mix(c, usual, t);
						return this.mix(c, dark ? [0, 0, 0] : [255, 255, 255], t);
					};
					const lean = (dl) => {
						const t = this.tone(c, dark ? dl : -dl);
						return contrast(lumOf(this.parse(t)), lumOf(text)) >= 4.5 ? t : this.tone(c, (dark ? -dl : dl) * 0.35);
					};
					return {
						'--pfx-bg': this.mix(c, c, 0),
						'--pfx-raised': this.site ? lean(0.05) : shade(dark ? 0.07 : 0.05),
						'--pfx-hover': this.site ? lean(0.1) : shade(dark ? 0.14 : 0.11),
						'--pfx-border': line ? this.mix(line, line, 0) : !this.site ? this.mix(c, dark ? [255, 255, 255] : [0, 0, 0], 0.17) : ink ? this.mix(c, ink, 0.3) : this.tone(c, dark ? 0.12 : -0.12),
						'--pfx-text': this.mix(text, text, 0),
						'--pfx-muted': this.mix(text, c, 0.35),
						'--pfx-faint': this.mix(text, c, 0.5),
						'--pfx-active-bg': this.mix(c, [59, 143, 230], dark ? 0.3 : 0.22),
						'--pfx-active-border': '#5fb0ee',
						'--pfx-star': dark ? '#FFD700' : '#c99700',
						'--pfx-arrows': `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="8" height="12"><path d="M4 0L8 5H0zM0 7h8l-4 5z" fill="rgb(${text.join(',')})"/></svg>`)}")`,
						'--pfx-lift': this.tone(c, dark ? 0.04 : -0.04)
					};
				}
			},
			quickSave: {
				saveSlotsKey: 'maker_picmix_saves',
				autosaveSlotKey: 'maker_picmix_autosave',
				maxSlots: 3,
				init() {
					PicMixMakerExtension.ui.$quickSaveButton.on('click', async () => await this.openDialog());
					$('#mk-save-dialog-close').on('click', () => this.closeDialog());
					$(document).on('click', '#mk-save-slots .save-btn, #mk-save-slots .overwrite-btn', async (e) => await this.save(this.getSlotIndex(e)));
					$(document).on('click', '#mk-save-slots .load-btn', async (e) => await this.load(this.getSlotIndex(e)));
					$(document).on('click', '#mk-save-slots .export-btn', async (e) => await this.export(this.getSlotIndex(e)));
					$(document).on('click', '#mk-save-slots .import-btn', (e) => this.import(this.getSlotIndex(e)));
					$(document).on('click', '.autosave-load-btn', async () => await this.loadAutosave());
					$(document).on('click', '.autosave-export-btn', async () => await this.exportAutosave());
					$('#mk-quick-save-dialog').on('change', '#mk-import-slot-data-input', (e) => this.processImportFile(e));
				},
				getSlotIndex: (e) => $(e.currentTarget).closest('.mk-save-slot').data('slot-index'),
				async openDialog() {
					PicMixMakerExtension.ui.$quickSaveDialog.fadeIn();
					await PicMixMakerExtension.features.quickSave.renderSlots();
				},
				closeDialog: () => PicMixMakerExtension.ui.$quickSaveDialog.fadeOut(),
				async getSavedSlots() {
					return (await localforage.getItem(PicMixMakerExtension.features.quickSave.saveSlotsKey)) || [];
				},
				getThumbnailDataUrl: (width, height) => window.maker.canvas.toDataURL({
					format: 'jpeg',
					quality: 0.2,
					multiplier: Math.min(width / window.maker.canvas.width, height / window.maker.canvas.height)
				}),
				async renderSlots() {
					const $slotList = $('#mk-save-slots').empty();
					if (PicMixMakerExtension.settings.get('enableAutosave')) {
						const autosaveData = await localforage.getItem(this.autosaveSlotKey);
						if (autosaveData) {
							const slotTime = new Date(autosaveData.timestamp).toLocaleString();
							const $autosaveEl = $(`<li class="mk-save-slot autosave-slot"></li>`);
							$autosaveEl.html(`<img class="slot-thumbnail" src="${autosaveData.thumbnail || ''}" alt="Autosave Thumbnail"><span class="slot-title">Autosave</span><span class="slot-subtitle">${slotTime}</span><div class="slot-actions"><button class="autosave-load-btn">Load</button><button class="autosave-export-btn">Export</button></div>`);
							$slotList.append($autosaveEl);
						}
					}
					const slots = await this.getSavedSlots();
					for (let i = 0; i < this.maxSlots; i++) {
						const slotData = slots[i];
						const $slotEl = $(`<li class="mk-save-slot" data-slot-index="${i}"></li>`);
						if (slotData) {
							const slotTime = new Date(slotData.timestamp).toLocaleString();
							$slotEl.html(`<img class="slot-thumbnail" src="${slotData.thumbnail || ''}" alt="Thumbnail"><span class="slot-title">Slot ${i + 1}</span><span class="slot-subtitle">${slotTime}</span><div class="slot-actions"><button class="load-btn">Load</button><button class="overwrite-btn">Save</button></div><button class="export-btn">Export</button><button class="import-btn">Import</button>`);
						} else {
							$slotEl.html(`<div class="slot-thumbnail empty-thumbnail"></div><span class="slot-title">Slot ${i + 1} (Empty)</span><div class="slot-actions"><button class="save-btn">Save Here</button><button class="import-btn">Import</button></div>`);
						}
						$slotList.append($slotEl);
					}
				},
				async autosave() {
					const customProperties = PicMixMakerExtension.utils.SAVE_KEYS;
					const canvasJson = PicMixMakerExtension.features.folders.exporting(() => JSON.stringify(window.maker.canvas.toJSON(customProperties.concat('pfxFolder'))));
					if (canvasJson === '{"version":"' + fabric.version + '","objects":[]}') {
						return;
					}
					const thumbnailData = this.getThumbnailDataUrl(100, 100);
					const autosaveData = {
						data: canvasJson,
						thumbnail: thumbnailData,
						timestamp: new Date().toISOString()
					};
					try {
						await localforage.setItem(this.autosaveSlotKey, autosaveData);
						if ($('#mk-quick-save-dialog').is(':visible')) {
							await this.renderSlots();
						}
					} catch (e) {
						console.error('autosave failed:', e);
					}
				},
				async loadAutosave() {
					const autosaveData = await localforage.getItem(this.autosaveSlotKey);
					if (!autosaveData) {
						alert('no autosave data found!');
						return;
					}
					const hasObjects = window.maker.canvas.getObjects().length > 0;
					if (!hasObjects || confirm('load autosave? your current work will be lost.')) {
						window.maker.setCanvasLoading(true);
						window.maker.canvas.clear();
						window.maker.canvas.loadFromJSON(autosaveData.data, () => {
							window.maker.canvas.renderAll();
							alert('autosave loaded!');
							window.maker.setCanvasLoading(false);
						});
						this.closeDialog();
					}
				},
				async exportAutosave() {
					const autosaveData = await localforage.getItem(this.autosaveSlotKey);
					if (!autosaveData) return alert('no autosave data to export!');
					PicMixMakerExtension.utils.saveText(PicMixMakerExtension.utils.packExport(autosaveData), 'picmix-autosave.json');
				},
				async save(slotIndex) {
					const slots = await this.getSavedSlots();
					if (slots[slotIndex] && !confirm(`are you sure you want to overwrite slot ${slotIndex + 1}?`)) {
						return;
					}
					const customProperties = PicMixMakerExtension.utils.SAVE_KEYS;
					const canvasJson = PicMixMakerExtension.features.folders.exporting(() => JSON.stringify(window.maker.canvas.toJSON(customProperties.concat('pfxFolder'))));
					const thumbnailData = this.getThumbnailDataUrl(100, 100);
					while (slots.length < this.maxSlots) slots.push(null);
					slots[slotIndex] = {
						data: canvasJson,
						thumbnail: thumbnailData,
						timestamp: new Date().toISOString()
					};
					try {
						await localforage.setItem(this.saveSlotsKey, slots);
						alert('picmix saved!');
					} catch (e) {
						alert('Error: could not save. the storage may be full. ');
					}
					await this.renderSlots();
				},
				async load(slotIndex) {
					const slots = await this.getSavedSlots();
					const slotData = slots[slotIndex];
					if (!slotData) return alert('this slot is empty!');
					if (confirm('load this picmix? your current work will be lost.')) {
						window.maker.setCanvasLoading(true);
						window.maker.canvas.clear();
						window.maker.canvas.loadFromJSON(slotData.data, () => {
							window.maker.canvas.renderAll();
							alert('picmix loaded!');
							window.maker.setCanvasLoading(false);
						});
						this.closeDialog();
					}
				},
				async export (slotIndex) {
					const slots = await this.getSavedSlots();
					const slotData = slots[slotIndex];
					if (!slotData) return alert('this slot is empty!');
					PicMixMakerExtension.utils.saveText(PicMixMakerExtension.utils.packExport(slotData), `picmix-save-slot-${slotIndex + 1}.json`);
					alert('picmix data exported');
				},
				import(slotIndex) {
					$('#mk-import-slot-data-input').data('slot-index', slotIndex).val('').click();
				},
				processImportFile(event) {
					const file = event.target.files[0];
					const $input = $(event.target);
					const slotIndex = $input.data('slot-index');
					if (!file || typeof slotIndex === 'undefined') {
						return;
					}
					const reader = new FileReader();
					reader.onload = async (e) => {
						try {
							const slotData = PicMixMakerExtension.utils.readExport(e.target.result);
							if (slotData && slotData.data && slotData.thumbnail && slotData.timestamp) {
								let slots = await this.getSavedSlots();
								const isOverwrite = !!slots[slotIndex];
								const confirmMessage = isOverwrite ? `are you sure you want to import and overwrite Slot ${slotIndex + 1}? this action cannot be undone.` : `import this picmix into Slot ${slotIndex + 1}?`;
								if (confirm(confirmMessage)) {
									while (slots.length < this.maxSlots) slots.push(null);
									slots[slotIndex] = slotData;
									await localforage.setItem(this.saveSlotsKey, slots);
									alert(`picmix successfully imported into Slot ${slotIndex + 1}.`);
									await this.renderSlots();
								}
							} else {
								alert('the selected file is not a valid picmix save slot file');
							}
						} catch (error) {
							alert('error parsing file. please ensure it is a valid JSON file');
							console.error("PicMix Slot Import Error:", error);
						} finally {
							$input.val('');
						}
					};
					reader.readAsText(file);
				}
			},
			favorites: {
				// ---- local favorites ----
				// in 'local' mode, stars save the full pics record into IndexedDB localforage as json... i later learned tampermonkey got that shit built in... whatever...
				originalDisplayStamps: null,
				localKey: 'pictweax_local_favorites',
				localMap: new Map(),
				stampCache: new Map(),
				lastShownStamps: [],
				renderingLocal: false,
				showingLocal: false,
				localPage: 0,
				pageSize: 18,
				savedPager: null,
				getPerPage() {
					const n = window.maker && window.maker.config && parseInt(window.maker.config.stampsPerPage, 10);
					return n > 0 ? n : 18;
				},
				$bar: null,
				watchEarly(tries = 400) {
					const m = window.maker;
					if (!m || typeof m.displayStamps !== 'function') {
						if (tries > 0) setTimeout(() => this.watchEarly(tries - 1), 50);
						return;
					}
					if (m.displayStamps.pfxOrig) return;
					const orig = m.displayStamps, fav = this;
					const early = function(list) {
						fav.early = Array.isArray(list) ? list : null;
						return orig.apply(this, arguments);
					};
					early.pfxOrig = orig;
					m.displayStamps = early;
				},
				init() {
					const shown = window.maker.displayStamps;
					this.originalDisplayStamps = (shown && shown.pfxOrig) || shown;
					const pages = window.maker.displayStampsPages, fav = this;
					if (typeof pages === 'function') {
						window.maker.displayStampsPages = function(total) {
							const b = fav.viewBusy;
							if (b && b.live) {
								b.total = +total > 0 ? +total : null;
								if (b.items) fav.viewDone();
								return;
							}
							return pages.apply(this, arguments);
						};
					}
					this.buildBar();
					this.buildDrawer();
					try {
						this.channel = new BroadcastChannel('pictweax-local-favorites');
						this.channel.onmessage = () => this.onExternalChange();
					} catch (e) {}
				},
				patch() {
					if (window.maker.displayStamps !== this.patchedDisplayStamps) {
						window.maker.displayStamps = this.patchedDisplayStamps;
					}
					const early = this.early;
					this.early = null;
					if (early && !this.showingLocal && !this.lastShownStamps.length && $('#mk-stamps-list .mk-stamp-preview').length >= early.length) {
						const stamps = this.prepStamps(early);
						this.noteShown(stamps);
						this.decorate(stamps);
					}
				},
				unpatch() {
					this.early = null;
					if (this.originalDisplayStamps) {
						window.maker.displayStamps = this.originalDisplayStamps;
					}
				},
				isLocalMode() {
					return PicMixMakerExtension.settings.get('favoritesMode') !== 'site';
				},
				importedView() {
					if (!this.kindsSelect || !document.contains(this.kindsSelect)) this.kindsSelect = Array.from(document.querySelectorAll('select')).find(sel => Array.from(sel.options).some(o => /import/i.test(o.value + ' ' + o.text))) || null;
					const opt = this.kindsSelect && this.kindsSelect.options[this.kindsSelect.selectedIndex];
					return !!opt && /import/i.test(opt.value + ' ' + opt.text);
				},
				// ---- storage ----
				async loadLocal() {
					try {
						const saved = await localforage.getItem(this.localKey);
						this.localMap = new Map(Object.entries(saved || {}));
						const folders = await localforage.getItem(this.localKey + '_folders');
						this.favFolders = Array.isArray(folders) ? folders : [];
						this.localMap.forEach(r => {
							if (!r || !r._pfxFolder) return;
							r._pfxFolders = (r._pfxFolders || []).concat(r._pfxFolder);
							delete r._pfxFolder;
						});
						let repaired = false;
						this.localMap.forEach(r => {
							if (PFX_fixRecord(r)) repaired = true;
						});
						if (repaired) await localforage.setItem(this.localKey, Object.fromEntries(this.localMap));
					} catch (e) {
						console.error('pictweax: could not load local favorites', e);
						this.localMap = new Map();
					}
				},
				async saveLocal() {
					this.onLocalChanged();
					try {
						await localforage.setItem(this.localKey, Object.fromEntries(this.localMap));
						await localforage.setItem(this.localKey + '_folders', this.favFolders || []);
						if (this.channel) this.channel.postMessage('changed');
					} catch (e) {
						console.error('pictweax: could not save local favorites', e);
						alert('could not save local favorites. browser storage may be full or blocked.');
					}
				},
				cleanStamp(stamp) {
					const out = {};
					if (!stamp) return out;
					Object.keys(stamp).forEach(k => {
						const v = stamp[k];
						if (v === null || ['string', 'number', 'boolean'].includes(typeof v)) {
							out[k] = v;
						} else if (Array.isArray(v) || (typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype)) {
							try {
								out[k] = JSON.parse(JSON.stringify(v));
							} catch (e) {}
						}
					});
					return out;
				},
				isLocalFav(id) {
					return this.localMap.has(String(id));
				},
				toggleLocal(stampId, stampKey) {
					const id = String(stampId);
					if (this.localMap.has(id)) {
						this.localMap.delete(id);
					} else {
						let record;
						const raw = this.stampCache.get(id);
						if (raw) {
							record = this.cleanStamp(raw);
						} else {
							const info = (window.maker.stampInfos || []).find(i => String(i.id) === id);
							record = this.cleanStamp(info);
						}
						if (record.id == null) record.id = stampId;
						if (!record.key && stampKey) record.key = stampKey;
						record._localFavAddedAt = Date.now();
						PFX_fixRecord(record);
						this.localMap.set(id, record);
					}
					this.saveLocal();
					this.refreshStars();
					return this.localMap.has(id);
				},
				// ---- star buttons ----
				getStampKeyFromSrcThumb(srcThumbUrl) {
					const match = srcThumbUrl.match(/_([a-f0-9]+)\.(png|gif|jpg)$/i);
					return (match && match[1]) ? match[1] : null;
				},
				setButtonState(button, isFav) {
					const local = this.isLocalMode();
					button.dataset.fav = isFav ? '1' : '0';
					button.innerHTML = isFav ? '&#9733;' : '&#9734;';
					button.style.color = isFav ? 'var(--pfx-used, #FFD700)' : 'black';
					button.title = local ? (isFav ? 'remove from favs' : 'add to localfavs') : (isFav ? 'Unfavorite' : 'Favorite');
				},
				createFavoriteButton(stampId, stampKey, isFavorite) {
					const fav = PicMixMakerExtension.features.favorites;
					const button = document.createElement('button');
					button.className = 'stamp-favorite-button';
					button.dataset.stampId = String(stampId);
					button.dataset.stampKey = String(stampKey || '');
					fav.setButtonState(button, fav.isLocalMode() ? fav.isLocalFav(stampId) : isFavorite);
					button.onclick = (event) => {
						event.stopPropagation();
						event.preventDefault();
						if (fav.isLocalMode()) {
							fav.toggleLocal(stampId, stampKey);
							return;
						}
						const currentIsFavorite = button.dataset.fav === '1';
						const originalSuccessCallback = window.addRemoveStampFavorite.successCallback;
						window.addRemoveStampFavorite.successCallback = (json) => {
							if (originalSuccessCallback) originalSuccessCallback(json);
							const targetStamp = window.maker.stampInfos.find(info => String(info.id) === String(stampId) && String(info.key) === String(stampKey));
							if (targetStamp) targetStamp.isFavorite = !currentIsFavorite;
							const cached = fav.stampCache.get(String(stampId));
							if (cached) cached.isFavorite = !currentIsFavorite;
							button.dataset.fav = currentIsFavorite ? '0' : '1';
							PicMixMakerExtension.features.layerEditor.update();
							window.addRemoveStampFavorite.successCallback = originalSuccessCallback;
						};
						window.addRemoveStampFavorite(button, stampId, stampKey, '&#9734;', '&#9733;', 'favorite-icon', 'remove-favorite-icon');
					};
					return button;
				},
				refreshStars() {
					const fav = this;
					const local = this.isLocalMode();
					$('.stamp-favorite-button').each(function() {
						const id = this.dataset.stampId;
						if (!id) return;
						if (local) {
							fav.setButtonState(this, fav.isLocalFav(id));
						} else {
							const info = (window.maker.stampInfos || []).find(i => String(i.id) === id);
							const cached = fav.stampCache.get(id);
							fav.setButtonState(this, !!((info && info.isFavorite) || (cached && cached.isFavorite)));
						}
					});
					this.updateBarInfo();
				},
				onModeChange() {
					if (this.showingLocal && !this.isLocalMode()) this.backToSite();
					this.refreshStars();
					this.updateBarInfo();
				},
				patchedDisplayStamps(_stamps) {
					const fav = PicMixMakerExtension.features.favorites;
					const stamps = fav.prepStamps(_stamps);
					if (fav.viewBusy && fav.viewBusy.live && !fav.renderingLocal) {
						fav.viewTake(stamps);
						return;
					}
					if (!fav.renderingLocal) fav.noteShown(stamps);
					fav.originalDisplayStamps.apply(window.maker, arguments);
					fav.decorate(stamps);
				},
				prepStamps(_stamps) {
					const fav = this;
					const stamps = Array.isArray(_stamps) ? _stamps : [];
					stamps.forEach(st => PFX_fixRecord(st));
					stamps.forEach(stamp => {
						if (!stamp) return;
						if (!stamp.key && stamp.srcThumb) stamp.key = fav.getStampKeyFromSrcThumb(stamp.srcThumb);
						const existingInfo = window.maker.stampInfos.find(info => String(info.id) === String(stamp.id) && String(info.key) === String(stamp.key));
						if (existingInfo) stamp.isFavorite = existingInfo.isFavorite;
						else if (typeof stamp.isFavorite === 'undefined') stamp.isFavorite = false;
						if (stamp.id != null) fav.stampCache.set(String(stamp.id), stamp);
					});
					return stamps;
				},
				noteShown(stamps) {
					const fav = this;
					fav.lastShownStamps = stamps;
					if (fav.showingLocal) fav.savedPager = null;
					fav.showingLocal = false;
					let upgraded = false;
					stamps.forEach(st => {
						const cur = st && st.id != null && fav.localMap.get(String(st.id));
						if (cur && cur._pending && (st.srcNormal || st.src)) {
							const full = fav.cleanStamp(st);
							full._localFavAddedAt = cur._localFavAddedAt;
							if (cur.customName) full.customName = cur.customName;
							delete full.isFavorite;
							PFX_fixRecord(full);
							fav.localMap.set(String(st.id), full);
							upgraded = true;
						}
					});
					if (upgraded) setTimeout(() => fav.saveLocal(), 0);
				},
				decorate(stamps) {
					const fav = this;
					const $previews = $('#mk-stamps-list .mk-stamp-preview');
					const offset = Math.max(0, $previews.length - stamps.length);
					const own = !fav.renderingLocal && fav.importedView();
					$previews.slice(offset).each(function(index) {
						const stampInfo = stamps[index];
						if (!own && stampInfo && stampInfo.id != null && (stampInfo.key || fav.isLocalMode())) {
							if (!$(this).find('.stamp-favorite-button').length) {
								const favButton = fav.createFavoriteButton(stampInfo.id, stampInfo.key, stampInfo.isFavorite);
								$(this).css('position', 'relative').append(favButton);
								$(favButton).css({
									position: 'absolute',
									top: '2px',
									right: '2px'
								});
							}
						}
					});
					fav.ensureBar();
					fav.updateBarInfo();
				},
				// ---- local favorites browser bar ----
				buildBar() {
					this.$bar = $(`<div id="mk-local-fav-bar" style="display:none;">
						<button class="lf-open"></button>
						<span class="lf-pager">
							<button class="lf-prev" title="Previous page">&lsaquo;</button>
							<span class="lf-page"></span>
							<button class="lf-next" title="Next page">&rsaquo;</button>
						</span>
						<button class="lf-save-shown" title="Copy every stamp currently shown into local favorites">+ Save all</button>
					</div>`);
					this.$bar.on('click', '.lf-open', () => this.showingLocal ? this.backToSite() : this.showLocal(0));
					this.$bar.on('click', '.lf-prev', () => this.showLocal(this.localPage - 1));
					this.$bar.on('click', '.lf-next', () => this.showLocal(this.localPage + 1));
					this.$bar.on('click', '.lf-save-shown', () => this.saveAllShown());
					this.ensureBar();
				},
				ensureBar() {
					if (!this.$bar) return;
					const $list = $('#mk-stamps-list');
					if ($list.length && !$.contains(document.documentElement, this.$bar[0])) {
						this.$bar.insertBefore($list);
					}
				},
				updateBarInfo() {
					$('#mk-local-fav-count').text(this.localMap.size);
					if (!this.$bar) return;
					const enabled = !!PicMixMakerExtension.settings.get('favorites') && this.isLocalMode();
					this.$bar.toggle(enabled);
					const n = this.localMap.size;
					const pages = Math.max(1, Math.ceil(n / this.getPerPage()));
					this.$bar.find('.lf-open').html(this.showingLocal ? '&lsaquo; Back' : `&#9733; Local favs (${n})`);
					this.$bar.find('.lf-pager').toggle(this.showingLocal && pages > 1 && typeof window.maker.displayStampsPages !== 'function');
					this.$bar.find('.lf-page').text(`${this.localPage + 1} / ${pages}`);
					this.$bar.find('.lf-save-shown').toggle(!this.showingLocal && this.lastShownStamps.length > 0 && !this.importedView());
					this.tightenBar();
					this.updateDrawer();
				},
				tightenBar() {
					const bar = this.$bar && this.$bar[0];
					if (!bar || !bar.offsetParent) return;
					bar.style.marginTop = '';
					let prev = bar.previousElementSibling;
					while (prev && !prev.offsetParent) prev = prev.previousElementSibling;
					if (!prev || getComputedStyle(prev).position === 'absolute' || getComputedStyle(prev).position === 'fixed') return;
					const gap = bar.getBoundingClientRect().top - prev.getBoundingClientRect().bottom;
					if (gap > 2) bar.style.marginTop = (parseFloat(getComputedStyle(bar).marginTop) || 0) - (gap - 2) + 'px';
				},
				showLocal(page = 0) {
					const all = this.sortedEntries().map(e => e[1]);
					if (!all.length) {
						alert('no local favorites yet! click ☆ to add one.');
						return;
					}
					const per = this.getPerPage();
					const pages = Math.max(1, Math.ceil(all.length / per));
					this.localPage = Math.min(Math.max(0, page), pages - 1);
					const slice = all.slice(this.localPage * per, (this.localPage + 1) * per).map(r => ({ ...r }));
					if (!this.showingLocal && !this.savedPager) {
						// remember where PicMix own pager was, to restore it for back
						this.savedPager = { offset: window.maker.currentStampsOffset, total: window.maker.lastTotalStamps };
					}
					$('#mk-stamps-list .mk-stamp-preview').remove();
					this.renderingLocal = true;
					try {
						window.maker.displayStamps(slice);
					} catch (e) {
						console.error('pictweax: PicMix could not display local favorites', e, slice[0]);
						alert('PicMix could not display the saved stamps. check the console (F12) for details.');
					} finally {
						this.renderingLocal = false;
					}
					this.showingLocal = true;
					// point page buttons at local favs
					if (typeof window.maker.displayStampsPages === 'function') {
						try {
							window.maker.currentStampsOffset = this.localPage * per;
							window.maker.displayStampsPages(all.length);
						} catch (e) {
							console.warn('pictweax: could not update page buttons', e);
						}
					}
					this.updateBarInfo();
				},
				restorePicMixPager() {
					const sp = this.savedPager;
					this.savedPager = null;
					if (!sp || typeof window.maker.displayStampsPages !== 'function') return;
					try {
						if (sp.offset !== undefined) window.maker.currentStampsOffset = sp.offset;
						window.maker.displayStampsPages(sp.total || 0);
					} catch (e) {}
				},
				backToSite() {
					this.showingLocal = false;
					$('#mk-stamps-list .mk-stamp-preview').remove();
					if (this.lastShownStamps.length) {
						window.maker.displayStamps(this.lastShownStamps);
					}
					this.restorePicMixPager();
					this.updateBarInfo();
				},
				saveAllShown() {
					const fresh = this.lastShownStamps.filter(s => s && s.id != null && !this.localMap.has(String(s.id)));
					if (!fresh.length) {
						alert('everything shown is already in your local favorites.');
						return;
					}
					if (!confirm(`copy ${fresh.length} stamp(s) into local favorites?`)) return;
					const now = Date.now();
					fresh.forEach((s, i) => {
						const rec = this.cleanStamp(s);
						rec._localFavAddedAt = now + i;
						PFX_fixRecord(rec);
						this.localMap.set(String(s.id), rec);
					});
					this.saveLocal();
					this.refreshStars();
				},
				// ---- side drawer ----
				$tab: null,
				$drawer: null,
				drawerChunk: 90,
				drawerRendered: 0,
				drawerRenderedOnce: false,
				drawerList: [],
				drawerFilter: '',
				drag: null,
				suppressClick: false,
				buildDrawer() {
					this.$tab = $(`<div id="pictweax-fav-tab" title="Local favorites"><span class="pfx-star">&#9733;</span><span class="pfx-arrow">&lsaquo;</span></div>`).hide().appendTo('body');
					this.$drawer = $(`<div id="pictweax-fav-drawer">
						<div class="pfx-head"><span class="pfx-title" title="switch list"><span class="pfx-view-arrow" aria-hidden="true">&#9650;</span><span class="pfx-title-text">Local favorites</span> <span class="pfx-count"></span></span><button class="pfx-folder-btn" type="button"></button><button class="pfx-close" type="button" title="close">&times;</button></div>
						<input class="pfx-search" type="text" placeholder="Filter by name ...">
						<div class="pfx-grid"></div>
						<div class="pfx-empty">no local favorites yet! click the &#9734; on any pic.</div>
					</div>`).hide().appendTo('body');
					this.$tab.on('click', () => this.setDrawerOpen(!this.isDrawerOpen()));
					this.$drawer.on('click', '.pfx-close', () => this.setDrawerOpen(false));
					this.$drawer.on('click', '.pfx-title', (e) => {
						e.stopPropagation();
						if (this.titleTap) this.titleTap = false;
						else this.viewMenu();
					});
					window.addEventListener('pointerdown', (e) => {
						this.titleTap = !!(this.$rename && this.$rename.hasClass('pfx-view-menu') && e.target.closest && e.target.closest('#pictweax-fav-drawer .pfx-title'));
					}, true);
					this.$drawer.on('click', '.pfx-folder-btn', (e) => {
						e.stopPropagation();
						if (this.inFolder) this.goFolder(null);
						else this.newFolder();
					});
					this.$drawer.on('click', '.pfx-ftile', (e) => {
						if (this.suppressClick || $(e.target).closest('.pfx-rename-btn').length) return;
						this.goFolder(e.currentTarget.dataset.folder);
					});
					this.$drawer.on('contextmenu', '.pfx-ftile', (e) => {
						e.preventDefault();
						this.folderMenu(e.currentTarget.dataset.folder, e.clientX, e.clientY);
					});
					this.$drawer.on('click', '.pfx-takeout', async (e) => {
						e.stopPropagation();
						const rec = this.localMap.get(String($(e.currentTarget).closest('.pfx-tile').attr('data-id')));
						if (!rec) return;
						rec._pfxFolders = (rec._pfxFolders || []).filter(id => id !== this.inFolder);
						if (!rec._pfxFolders.length) delete rec._pfxFolders;
						await this.saveLocal();
					});
					this.$drawer.on('pointerdown', '.pfx-ftile', (e) => {
						const ev = e.originalEvent;
						if (ev.button !== 0 || $(ev.target).closest('.pfx-rename-btn').length) return;
						ev.preventDefault();
						this.fdrag = { id: e.currentTarget.dataset.folder, tile: e.currentTarget, x: ev.clientX, y: ev.clientY, active: false };
					});
					window.addEventListener('pointermove', (e) => {
						const d = this.fdrag;
						if (!d) return;
						if (!d.active) {
							if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
							d.active = true;
							$(d.tile).addClass('pfx-fdragging');
							$('body').addClass('pfx-dragging');
						}
						this.$drawer.find('.pfx-fdrop-before, .pfx-fdrop-after').removeClass('pfx-fdrop-before pfx-fdrop-after');
						const hit = document.elementFromPoint(e.clientX, e.clientY), t = hit && hit.closest && hit.closest('.pfx-ftile');
						if (t && t !== d.tile) {
							const r = t.getBoundingClientRect();
							$(t).addClass(e.clientX > r.left + r.width / 2 ? 'pfx-fdrop-after' : 'pfx-fdrop-before');
						}
					}, true);
					window.addEventListener('pointerup', () => {
						const d = this.fdrag;
						if (!d) return;
						this.fdrag = null;
						$(d.tile).removeClass('pfx-fdragging');
						$('body').removeClass('pfx-dragging');
						if (!d.active) return;
						this.suppressClick = true;
						setTimeout(() => { this.suppressClick = false; }, 0);
						const $t = this.$drawer.find('.pfx-fdrop-before, .pfx-fdrop-after').first(), after = $t.hasClass('pfx-fdrop-after');
						this.$drawer.find('.pfx-fdrop-before, .pfx-fdrop-after').removeClass('pfx-fdrop-before pfx-fdrop-after');
						if (!$t.length) return;
						const list = this.favFolders, from = list.findIndex(f => f.id === d.id);
						if (from < 0) return;
						const [moved] = list.splice(from, 1);
						let to = list.findIndex(f => f.id === $t[0].dataset.folder);
						if (after) to++;
						list.splice(to, 0, moved);
						this.saveLocal();
					}, true);
					this.$drawer.on('input', '.pfx-search', (e) => {
						this.drawerFilter = e.currentTarget.value.trim().toLowerCase();
						this.renderDrawer(true);
					});
					this.$drawer.find('.pfx-grid').on('scroll', (e) => {
						const g = e.currentTarget;
						if (g.scrollTop + g.clientHeight > g.scrollHeight - 200) this.renderDrawerMore();
					});
					this.$drawer.on('click', '.pfx-tile .pfx-rename-btn', (e) => {
						e.stopPropagation();
						e.preventDefault();
						this.openRename($(e.currentTarget).closest('.pfx-tile').attr('data-id'));
					});
					this.$drawer.on('click', '.pfx-rename', (e) => e.stopPropagation());
					this.$drawer.find('.pfx-grid').on('scroll', () => this.closeRename());
					this.$drawer.on('click', '.pfx-unfav', (e) => {
						e.stopPropagation();
						const rec = this.recOf($(e.currentTarget).closest('.pfx-tile').attr('data-id'));
						if (this.drawerView === 'local') this.toggleLocal($(e.currentTarget).closest('.pfx-tile').attr('data-id'));
						else if (rec && rec.id != null) this.toggleLocal(rec.id, rec.key);
					});
					this.$drawer.on('click', '.pfx-tile', (e) => {
						if (this.suppressClick) return;
						const rec = this.recOf($(e.currentTarget).attr('data-id'));
						if (rec && !this.proxyClick(rec)) alert('could not use that sticker. check the console (F12) for details.');
					});
					// PicMix pager while local favorites are showing page through local favores instead
					document.addEventListener('click', (e) => {
						if (!this.showingLocal) return;
						const li = e.target && e.target.closest && e.target.closest('li[data-page]');
						if (!li) return;
						e.preventDefault();
						e.stopImmediatePropagation();
						const p = parseInt(li.getAttribute('data-page'), 10);
						if (p > 0) this.showLocal(p - 1);
					}, true);
					this.$drawer.on('pointerdown', '.pfx-tile', (e) => {
						const ev = e.originalEvent;
						if (ev.button !== 0 || $(ev.target).closest('.pfx-unfav, .pfx-rename-btn, .pfx-rename, .pfx-takeout').length) return;
						ev.preventDefault();
						this.drag = {
							id: e.currentTarget.dataset.id,
							src: (e.currentTarget.querySelector('img') || {}).src || '',
							startX: ev.clientX,
							startY: ev.clientY,
							active: false,
							$ghost: null
						};
					});
					window.addEventListener('pointermove', (e) => {
						const d = this.drag;
						if (!d) return;
						if (!d.active) {
							if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 5) return;
							d.active = true;
							d.$ghost = $('<img id="pictweax-fav-ghost" alt="">').attr('src', d.src).appendTo('body');
							$('body').addClass('pfx-dragging');
						}
						e.stopPropagation();
						d.$ghost.css({ left: e.clientX, top: e.clientY });
						const into = this.folderAt(e.clientX, e.clientY);
						this.$drawer.find('.pfx-ftile.pfx-fdrop').not(into || []).removeClass('pfx-fdrop');
						if (into) $(into).addClass('pfx-fdrop');
						this.setStageHighlight(this.isPointOverStage(e.clientX, e.clientY));
						$(this.getInkArea()).toggleClass('dragover', this.isPointOverInk(e.clientX, e.clientY));
					}, true);
					window.addEventListener('pointerup', (e) => {
						const d = this.drag;
						if (!d) return;
						this.drag = null;
						if (!d.active) return;
						e.stopPropagation();
						this.endDragVisuals(d);
						this.suppressClick = true;
						setTimeout(() => { this.suppressClick = false; }, 0);
						const into = this.folderAt(e.clientX, e.clientY);
						this.$drawer.find('.pfx-fdrop').removeClass('pfx-fdrop');
						if (into) {
							const rec = this.localMap.get(String(d.id));
							if (rec) {
								const id = into.dataset.folder;
								if (!(rec._pfxFolders || []).includes(id)) rec._pfxFolders = (rec._pfxFolders || []).concat(id);
								this.saveLocal();
							}
						} else if (this.isPointOverStage(e.clientX, e.clientY)) {
							this.dropFavorite(d.id, e.clientX, e.clientY, 'canvas');
						} else if (this.isPointOverInk(e.clientX, e.clientY)) {
							this.dropFavorite(d.id, e.clientX, e.clientY, 'ink');
						}
					}, true);
					const cancelDrag = () => {
						if (!this.drag) return;
						this.endDragVisuals(this.drag);
						this.drag = null;
					};
					window.addEventListener('pointercancel', cancelDrag, true);
					window.addEventListener('blur', cancelDrag);
					window.addEventListener('keydown', (e) => {
						if (e.key === 'Escape') cancelDrag();
					}, true);
					const relayout = PicMixMakerExtension.utils.debounce(() => this.updateDrawer(), 60);
					window.addEventListener('resize', relayout);
					if (window.ResizeObserver) {
						this._drawerRO = new ResizeObserver(relayout);
						this._drawerRO.observe(document.body);
					}
				},
				isDrawerOpen() {
					return !!PicMixMakerExtension.settings.get('favDrawerOpen');
				},
				setDrawerOpen(open) {
					if (!open) this.closeRename();
					PicMixMakerExtension.settings.set('favDrawerOpen', !!open); // assigns synchronously... better than async
					if (open) this.renderDrawer(true);
					this.updateDrawer();
				},
				drawerAllowed() {
					const s = PicMixMakerExtension.settings;
					return !!(s.get('favorites') && s.get('favDrawer') && this.isLocalMode());
				},
				getStampPanel() {
					const list = document.getElementById('mk-stamps-list');
					if (!list || list.getClientRects().length === 0) return null;
					let best = list;
					for (let p = list.parentElement; p && p !== document.body; p = p.parentElement) {
						if (p.getBoundingClientRect().width > 420) break;
						best = p;
					}
					return best;
				},
				updateDrawer() {
					if (!this.$tab || !this.$drawer) return;
					const panel = this.drawerAllowed() ? this.getStampPanel() : null;
					const open = !!panel && this.isDrawerOpen();
					this.$tab.toggle(!!panel).toggleClass('open', open);
					this.$tab.find('.pfx-arrow').html(open ? '&rsaquo;' : '&lsaquo;');
					this.$drawer.toggle(open);
					if (this.drawerRenderedOnce) this.head();
					else this.$drawer.find('.pfx-count').text(`(${this.localMap.size})`);
					if (!panel) return;
					this.positionDrawer(panel);
					if (open && !this.drawerRenderedOnce) this.renderDrawer(true);
				},
				positionDrawer(panel) {
					const r = panel.getBoundingClientRect();
					const sx = window.scrollX, sy = window.scrollY;
					const tabW = this.$tab.outerWidth() || 22, tabH = this.$tab.outerHeight() || 72, gap = 6, drawerW = 240;
					const tabLeft = Math.max(sx + 2, r.left + sx - tabW - 4);
					this.$tab.css({
						left: tabLeft,
						top: r.top + sy + r.height / 2 - tabH / 2
					});
					this.$drawer.css({
						left: Math.max(sx + 8, tabLeft - drawerW - gap),
						top: r.top + sy,
						width: drawerW,
						height: r.height
					});
				},
				onLocalChanged() {
					if (this.$drawer && this.isDrawerOpen()) this.renderDrawer(false);
					else this.drawerRenderedOnce = false;
				},
				sortedEntries() {
					return Array.from(this.localMap.entries()).sort((x, y) => ((y[1] && y[1]._localFavAddedAt) || 0) - ((x[1] && x[1]._localFavAddedAt) || 0));
				},
				displayName(rec) {
					return (rec && (rec.customName || rec.name || rec.title)) || '';
				},
				async renameLocal(id, newName) {
					await this.loadLocal();
					const rec = this.localMap.get(String(id));
					if (!rec) return;
					const name = String(newName || '').replace(/\s+/g, ' ').trim().slice(0, 120);
					if (!name || name === rec.name) delete rec.customName;
					else rec.customName = name;
					await this.saveLocal();
					this.renderDrawer(false);
				},
				openRename(id) {
					this.closeRename();
					const rec = this.localMap.get(String(id));
					const tile = this.$drawer && this.$drawer.find(`.pfx-tile[data-id="${String(id).replace(/"/g, '')}"]`)[0];
					if (!rec || !tile) return;
					this.nameBox({ value: rec.customName || rec.name || '', anchor: tile, save: (v) => this.renameLocal(id, v) });
					$(tile).addClass('pfx-editing');
				},
				nameBox({ value, ok, need, anchor, $host, save }) {
					this.closeRename();
					const $box = $(`<div class="pfx-rename">
						<input type="text" maxlength="120" spellcheck="false">
						<div class="pfx-row">
							<button type="button" class="pfx-cancel">Cancel</button>
							<button type="button" class="pfx-save"></button>
						</div>
					</div>`);
					const $ok = $box.find('.pfx-save').text(ok || 'Save');
					const $input = $box.find('input').val(value || '');
					const check = () => need && $ok.prop('disabled', !$input.val().trim());
					const done = () => {
						const v = $input.val();
						if (need && !v.trim()) return;
						this.closeRename();
						save(v);
					};
					$input.on('input', check);
					check();
					$box.on('click', '.pfx-save', done);
					$box.on('click', '.pfx-cancel', () => this.closeRename());
					// keep typing inside the box away from PicMix canvas shortcuts :x
					this.popKeys($input, done);
					this.popAt($box, this.popNear(anchor, 80, $host), $host);
					$input.trigger('focus').select();
					return $box;
				},
				popAt($box, css, $host) {
					$box.css(css).appendTo($host || this.$drawer);
					this.$rename = $box;
					setTimeout(() => {
						this._renameOutside = (ev) => {
							if (this.$rename && !this.$rename[0].contains(ev.target)) this.closeRename();
						};
						document.addEventListener('pointerdown', this._renameOutside, true);
					}, 0);
				},
				popNear(anchor, h, $host) {
					const dr = ($host || this.$drawer)[0].getBoundingClientRect(), tr = anchor.getBoundingClientRect(), w = 200;
					let left = tr.left - dr.left + tr.width / 2 - w / 2;
					left = Math.max(6, Math.min(left, dr.width - w - 6));
					let top = tr.bottom - dr.top + 4;
					if (top + h > dr.height) top = Math.max(6, tr.top - dr.top - h);
					return { left, top };
				},
				popKeys($input, save) {
					$input.on('keydown keyup keypress', (e) => {
						e.stopPropagation();
						if (e.type !== 'keydown') return;
						if (e.key === 'Enter') {
							e.preventDefault();
							save();
						} else if (e.key === 'Escape') {
							e.preventDefault();
							this.closeRename();
						}
					});
				},
				closeRename() {
					if (this._renameOutside) {
						document.removeEventListener('pointerdown', this._renameOutside, true);
						this._renameOutside = null;
					}
					if (this.$rename) {
						this.$rename.remove();
						this.$rename = null;
					}
					if (this.$drawer) this.$drawer.removeClass('pfx-menu-open').find('.pfx-editing').removeClass('pfx-editing');
				},
				folder(id) {
					return (this.favFolders || []).find(f => f.id === id) || null;
				},
				words(...values) {
					const out = new Set();
					values.forEach(v => (Array.isArray(v) ? v.join(' ') : String(v || '')).toLowerCase().split(/[^\p{L}\p{N}]+/u).forEach(w => w && out.add(w)));
					return out;
				},
				added(folder, rec) {
					return !!rec && (rec._pfxFolders || []).includes(folder.id);
				},
				stays(folder) {
					return folder.keep === undefined ? folder.mode === 'auto' : !!folder.keep;
				},
				inside(folder, rec) {
					if (!rec) return false;
					if (folder.mode !== 'auto' || this.added(folder, rec)) return this.added(folder, rec);
					const need = [...this.words(folder.name)];
					if (!need.length) return false;
					const have = folder.match === 'custom' ? this.words(rec.customName) : folder.match === 'both' ? this.words(rec.customName, rec.name, rec.title, rec.tags, rec.keywords) : this.words(rec.name, rec.title, rec.tags, rec.keywords);
					return folder.words === 'any' ? need.some(w => have.has(w)) : need.every(w => have.has(w));
				},
				getDrawerList() {
					if (this.drawerView !== 'local') {
						const f = this.drawerFilter, c = this.viewCache[this.drawerView];
						return (c ? c.items : []).map((r, i) => ['v' + i, r]).filter(([, r]) => !f || [r.name, r.title, r.tags, r.keywords].some(v => v && String(v).toLowerCase().includes(f)));
					}
					let all = this.sortedEntries();
					const f = this.drawerFilter, open = this.inFolder && this.folder(this.inFolder);
					if (this.inFolder && !open) this.inFolder = null;
					if (open) all = all.filter(([, r]) => this.inside(open, r));
					else if (!f) {
						const leave = (this.favFolders || []).filter(g => !this.stays(g));
						if (leave.length) all = all.filter(([, r]) => !leave.some(g => this.inside(g, r)));
					}
					if (f) {
						all = all.filter(([, r]) => r && (r.customName ? [r.customName, r.tags, r.keywords] : [r.name, r.title, r.tags, r.keywords]).some(v => v && String(v).toLowerCase().includes(f)));
					}
					return all;
				},
				folderAt(x, y) {
					if (!this.$drawer || this.inFolder) return null;
					const hit = document.elementFromPoint(x, y), t = hit && hit.closest && hit.closest('.pfx-ftile');
					return t && this.folder(t.dataset.folder) ? t : null;
				},
				folderTiles() {
					if (this.inFolder || this.drawerView !== 'local') return [];
					const f = this.drawerFilter, icons = PicMixMakerExtension.features.folders.ICONS, all = this.sortedEntries();
					return (this.favFolders || []).filter(g => !f || g.name.toLowerCase().includes(f)).map(g => {
						const tile = document.createElement('div');
						tile.className = 'pfx-ftile' + (g.mode === 'auto' ? ' pfx-auto' : '');
						tile.dataset.folder = g.id;
						const n = all.filter(([, r]) => this.inside(g, r)).length;
						tile.title = g.name + '\nright click for more';
						tile.innerHTML = `<span class="pfx-ficon"><span class="pfx-fshut">${icons.shut}</span><span class="pfx-fopen">${icons.open}</span><span class="pfx-fcount">${n}</span></span><span class="pfx-fname"></span>${g.mode === 'auto' ? '<span class="pfx-ftag" aria-hidden="true">#</span>' : ''}`;
						tile.querySelector('.pfx-fname').textContent = g.name;
						return tile;
					});
				},
				head() {
					const open = this.inFolder && this.folder(this.inFolder), icons = PicMixMakerExtension.features.folders.ICONS;
					const $btn = this.$drawer.find('.pfx-folder-btn');
					$btn.html(open ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5.5M11 5.5 4.5 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' : icons.add).attr('title', open ? 'back to home' : 'new folder');
					const local = this.drawerView === 'local', c = this.viewCache[this.drawerView];
					$btn.toggle(local);
					this.$drawer.find('.pfx-title-text').text(!local ? this.viewLabel(this.drawerView) : open ? open.name : 'Local favorites');
					this.$drawer.find('.pfx-count').text(`(${!local ? (c ? (c.total ? Math.max(c.total, c.items.length) : c.items.length + (c.done ? '' : '+')) : '\u2026') : open ? this.drawerList.length : this.localMap.size})`);
					this.$drawer.find('.pfx-search').attr('placeholder', open && local ? 'Filter this folder ...' : 'Filter by name ...');
				},
				drawerView: 'local',
				viewCache: {},
				viewBusy: null,
				VIEWS: [['local', 'Local favorites'], ['_imported_', 'My imported stickers'], ['_perso_', 'My personal stickers'], ['_favorite_', 'My favorite stickers']],
				viewLabel(view) {
					const opt = view !== 'local' && document.querySelector(`#mk-categories-select option[value="${view}"]`);
					return (opt && opt.textContent.trim()) || (this.VIEWS.find(v => v[0] === view) || [, ''])[1];
				},
				recOf(id) {
					id = String(id);
					if (this.drawerView === 'local' || !/^v\d+$/.test(id)) return this.localMap.get(id);
					const c = this.viewCache[this.drawerView];
					return c ? c.items[+id.slice(1)] : null;
				},
				viewMenu() {
					this.closeRename();
					const $box = $('<div class="pfx-rename pfx-folder-menu pfx-view-menu"></div>');
					this.VIEWS.forEach(([view]) => {
						if (view !== 'local' && !document.querySelector(`#mk-categories-select option[value="${view}"]`)) return;
						$('<button type="button"></button>').text(this.viewLabel(view)).toggleClass('pfx-on', view === this.drawerView).on('click', () => {
							this.closeRename();
							this.setView(view);
						}).appendTo($box);
					});
					$box.on('click', (e) => e.stopPropagation());
					const dr = this.$drawer[0].getBoundingClientRect(), tr = this.$drawer.find('.pfx-title')[0].getBoundingClientRect();
					this.popAt($box, { left: Math.max(0, tr.left - dr.left - 4), top: 0, width: 'auto' });
					const h = $box.outerHeight();
					$box.css('top', dr.top > h + 10 ? -h - 4 : tr.bottom - dr.top + 4);
					this.$drawer.addClass('pfx-menu-open');
				},
				setView(view) {
					const again = view === this.drawerView;
					this.drawerView = view;
					this.inFolder = null;
					this.drawerFilter = '';
					this.$drawer.find('.pfx-search').val('');
					if (view === 'local') return this.renderDrawer(true);
					if (view === '_imported_') {
						const own = (window.maker.importedStamps || []).filter(r => r && (r.srcThumb || r.src || r.srcNormal));
						if (own.length || !(window.maker.importedStamps || []).length) {
							this.viewCache[view] = { items: own.map(r => ({ ...r })), total: own.length };
							return this.renderDrawer(true);
						}
					}
					if (!this.viewCache[view] || again) this.viewLoad(0);
					this.renderDrawer(true);
				},
				viewLoad(offset) {
					const maker = window.maker, sel = document.getElementById('mk-categories-select');
					if (this.viewBusy || !sel || typeof maker.loadStamps !== 'function') return;
					this.lastPull = Date.now();
					const view = this.drawerView, list = document.getElementById('mk-stamps-list');
					let box = sel.parentElement;
					while (box && list && !box.contains(list)) box = box.parentElement;
					const typed = Array.from((box || sel.parentElement).querySelectorAll('input[type="text"], input[type="search"], input:not([type])')).filter(i => !i.closest('#pictweax-fav-drawer') && i.value);
					const keep = { cat: sel.value, offset: maker.currentStampsOffset, total: maker.lastTotalStamps, typed: typed.map(i => [i, i.value]) };
					this.viewBusy = { view, offset, keep, live: true, items: null, total: null, timer: setTimeout(() => this.viewDone(), 15000) };
					sel.value = view;
					maker.currentStampsOffset = offset;
					typed.forEach(i => { i.value = ''; });
					try {
						maker.loadStamps();
					} catch (e) {
						console.error('pictweax: PicMix could not load that list', e);
						this.viewDone();
					} finally {
						sel.value = keep.cat;
						typed.forEach(i => { i.value = keep.typed.find(t => t[0] === i)[1]; });
					}
				},
				viewTake(stamps) {
					const b = this.viewBusy;
					if (!b || b.items) return;
					b.items = stamps.map(r => ({ ...r }));
					b.wait = setTimeout(() => this.viewDone(), b.total == null ? 300 : 0);
				},
				viewDone() {
					const b = this.viewBusy;
					if (!b) return;
					clearTimeout(b.timer);
					clearTimeout(b.wait);
					b.live = false;
					this.viewBusy = null;
					const maker = window.maker;
					if (this.showingLocal) this.showLocal(this.localPage);
					else {
						$('#mk-stamps-list .mk-stamp-preview').remove();
						this.renderingLocal = true;
						try {
							if (this.lastShownStamps.length) maker.displayStamps(this.lastShownStamps);
						} finally {
							this.renderingLocal = false;
						}
						maker.currentStampsOffset = b.keep.offset;
						try {
							if (typeof maker.displayStampsPages === 'function') maker.displayStampsPages(b.keep.total || 0);
						} catch (e) {}
					}
					maker.lastTotalStamps = b.keep.total;
					const c = this.viewCache[b.view] || { items: [], total: 0 };
					const key = (r) => String(r.id != null ? r.id : r.srcThumb || r.src);
					if (!b.offset) {
						c.items = [];
						c.done = false;
						c.total = 0;
						c.size = 0;
					}
					if (b.items) {
						const had = new Set(c.items.map(key)), fresh = b.items.filter(r => !had.has(key(r)));
						if (!b.offset) c.size = b.items.length;
						c.items = c.items.concat(fresh);
						if (b.total) c.total = b.total;
						c.failed = false;
						if (!fresh.length || b.items.length < c.size || (c.total && c.items.length >= c.total)) c.done = true;
					} else {
						c.done = true;
						if (!c.items.length) c.failed = true;
					}
					this.viewCache[b.view] = c;
					if (this.drawerView === b.view) this.renderDrawer(!b.offset);
					this.updateBarInfo();
				},
				goFolder(id) {
					this.inFolder = id;
					this.drawerFilter = '';
					this.$drawer.find('.pfx-search').val('');
					this.renderDrawer(true);
				},
				newFolder() {
					this.folderBox(this.$drawer.find('.pfx-folder-btn')[0], null);
				},
				sameName(a, b) {
					const t = (v) => String(v || '').replace(/\s+/g, ' ').trim().toLowerCase();
					return t(a) === t(b);
				},
				folderSettings(folder) {
					this.folderBox(this.$drawer.find('.pfx-folder-btn')[0], null, folder);
				},
				folderBox(anchor, folder, preset) {
					this.closeRename();
					const n = Math.random().toString(36).slice(2, 8);
					const $box = $(`<div class="pfx-rename pfx-folder-box">
						<input type="text" maxlength="60" spellcheck="false" placeholder="Folder name">
						<div class="pfx-modes">
							<label><input type="radio" name="m${n}" value="diy"> Do it yourself</label>
							<label class="pfx-auto-pick"><input type="radio" name="m${n}" value="auto"> Autosort by tag</label>
							<div class="pfx-match">
								<label><input type="radio" name="t${n}" value="orig"> Use original names</label>
								<label><input type="radio" name="t${n}" value="custom"> Use custom names</label>
								<label><input type="radio" name="t${n}" value="both"> Use both</label>
							</div>
							<div class="pfx-words">
								<label><input type="radio" name="w${n}" value="all"> Match every word</label>
								<label><input type="radio" name="w${n}" value="any"> Match any word</label>
							</div>
							<div class="pfx-keep">
								<label><input type="radio" name="k${n}" value="leave"> Stickers leave home</label>
								<label><input type="radio" name="k${n}" value="stay"> Stickers stay home</label>
							</div>
						</div>
						<div class="pfx-orig"></div>
						<div class="pfx-row"><button type="button" class="pfx-cancel">Cancel</button><button type="button" class="pfx-save"></button></div>
					</div>`);
					$box.find('.pfx-save').text(folder ? 'Save' : 'Create');
					if (folder) {
						$box.find('.pfx-modes').remove();
						if (folder.mode === 'auto') $box.find('.pfx-orig').text('Autosort by tag: ' + (folder.match === 'custom' ? 'custom names' : folder.match === 'both' ? 'original and custom names' : 'original names'));
					}
					const $input = $box.find('input[type="text"]').val(folder ? folder.name : preset ? preset.name : '');
					const pick = (g) => $box.find(`input[name="${g}${n}"]:checked`).val();
					const set = (g, v) => v && $box.find(`input[name="${g}${n}"][value="${v}"]`).prop('checked', true);
					if (preset) {
						set('m', preset.mode === 'auto' ? 'auto' : 'diy');
						if (preset.mode === 'auto') {
							set('t', preset.match || 'orig');
							set('w', preset.words === 'any' ? 'any' : 'all');
						}
						set('k', this.stays(preset) ? 'stay' : 'leave');
					}
					const twin = () => (this.favFolders || []).find(f => this.sameName(f.name, $input.val()));
					const sync = () => {
						const mode = pick('m'), $keep = $box.find('.pfx-keep');
						$box.find('.pfx-match').toggle(mode === 'auto');
						$box.find('.pfx-words').toggle(mode === 'auto' && !!pick('t'));
						$keep.appendTo($box.find('.pfx-modes')).toggle(mode === 'auto' ? !!pick('t') && !!pick('w') : mode === 'diy');
						$box.find('.pfx-save').prop('disabled', !folder && !(mode && pick('k') && (mode !== 'auto' || (pick('t') && pick('w')))));
						if (!folder) $box.find('.pfx-save').text(twin() ? 'Save' : 'Create');
					};
					$box.on('change', 'input[type="radio"]', sync);
					$input.on('input', sync);
					sync();
					const save = () => {
						const name = String($input.val() || '').replace(/\s+/g, ' ').trim().slice(0, 60);
						if (!name) return $input.trigger('focus');
						if ($box.find('.pfx-save').prop('disabled')) return;
						this.closeRename();
						if (folder) folder.name = name;
						else {
							const mode = pick('m'), auto = mode === 'auto';
							const cfg = { name, mode, match: auto ? pick('t') : undefined, words: auto ? pick('w') : undefined, keep: pick('k') === 'stay' };
							const same = twin();
							this.favFolders = this.favFolders || [];
							if (same) Object.assign(same, cfg);
							else this.favFolders.unshift({ id: 'f' + Date.now().toString(36) + n, ...cfg, created: Date.now() });
						}
						this.saveLocal();
					};
					$box.on('click', '.pfx-save', save);
					$box.on('click', '.pfx-cancel', () => this.closeRename());
					$box.on('click', (e) => e.stopPropagation());
					this.popKeys($input, save);
					this.popAt($box, this.popNear(anchor, 170));
					$input.trigger('focus').select();
				},
				folderMenu(id, x, y) {
					this.closeRename();
					const g = this.folder(id);
					if (!g) return;
					const dr = this.$drawer[0].getBoundingClientRect();
					const $box = $('<div class="pfx-rename pfx-folder-menu"><button type="button" class="pfx-set">settings</button><button type="button" class="pfx-ren">rename</button><button type="button" class="pfx-del">delete</button></div>');
					$box.find('.pfx-set').on('click', () => {
						this.closeRename();
						this.folderSettings(g);
					});
					$box.find('.pfx-ren').on('click', () => {
						const tile = this.$drawer.find('.pfx-ftile').filter((i, t) => t.dataset.folder === id)[0];
						this.closeRename();
						if (tile) this.folderBox(tile, g);
					});
					$box.find('.pfx-del').on('click', () => {
						this.closeRename();
						this.localMap.forEach(r => {
							if (!r || !r._pfxFolders) return;
							r._pfxFolders = r._pfxFolders.filter(x => x !== id);
							if (!r._pfxFolders.length) delete r._pfxFolders;
						});
						this.favFolders = this.favFolders.filter(f => f.id !== id);
						this.saveLocal();
					});
					$box.on('click', (e) => e.stopPropagation());
					this.popAt($box, { left: Math.max(6, Math.min(x - dr.left, dr.width - 130)), top: y - dr.top, width: 'auto' });
				},
				renderDrawer(reset) {
					if (!this.$drawer) return;
					const $grid = this.$drawer.find('.pfx-grid');
					const keepScroll = reset ? 0 : $grid.scrollTop();
					const count = reset ? this.drawerChunk : Math.max(this.drawerChunk, this.drawerRendered);
					this.drawerList = this.getDrawerList();
					$grid.empty();
					$grid.append(this.folderTiles());
					this.drawerRendered = 0;
					this.appendTiles(count);
					this.head();
					$grid.scrollTop(keepScroll);
					const local = this.drawerView === 'local', c = this.viewCache[this.drawerView];
					const hasNames = (local ? Array.from(this.localMap.values()) : (c ? c.items : [])).some(r => r && (r.customName || r.name || r.title));
					this.$drawer.find('.pfx-search').toggle(hasNames);
					this.$drawer.find('.pfx-empty').text(local ? 'no local favorites yet! click the \u2606 on any pic.' : this.viewBusy ? 'loading ...' : c && c.failed ? 'PicMix did not send this list. try again from the menu above.' : 'nothing here yet.').toggle(local ? this.localMap.size === 0 : !(c && c.items.length));
					this.head();
					this.drawerRenderedOnce = true;
					this.fill();
				},
				fill() {
					cancelAnimationFrame(this.filling);
					this.filling = requestAnimationFrame(() => {
						const g = this.$drawer && this.$drawer.find('.pfx-grid')[0];
						if (g && g.clientHeight && g.scrollHeight - g.clientHeight < 200) this.renderDrawerMore();
					});
				},
				renderDrawerMore() {
					if (this.drawerRendered < this.drawerList.length) {
						this.appendTiles(this.drawerChunk);
						return this.fill();
					}
					if (this.drawerView === 'local' || this.drawerView === '_imported_' || this.viewBusy || this.drawerFilter) return;
					const c = this.viewCache[this.drawerView];
					if (!c || c.done || !c.items.length) return;
					const wait = 700 - (Date.now() - (this.lastPull || 0));
					if (wait > 0) {
						if (!this.pullTimer) this.pullTimer = setTimeout(() => {
							this.pullTimer = null;
							this.renderDrawerMore();
						}, wait);
						return;
					}
					this.viewLoad(c.items.length);
				},
				appendTiles(n) {
					const grid = this.$drawer.find('.pfx-grid')[0];
					const slice = this.drawerList.slice(this.drawerRendered, this.drawerRendered + n);
					const frag = document.createDocumentFragment();
					slice.forEach(([id, rec]) => {
						const tile = document.createElement('div');
						tile.className = 'pfx-tile' + (rec && rec._pending ? ' pfx-pending' : '') + (rec && rec.customName ? ' pfx-renamed' : '');
						tile.draggable = false;
						tile.dataset.id = id;
						tile.title = this.displayName(rec) + (rec && rec._pending ? '\n(watermarked preview copy)' : '');
						const img = document.createElement('img');
						img.loading = 'lazy';
						img.crossOrigin = 'anonymous';
						img.draggable = false;
						img.alt = '';
						img.src = PFX_fixStampUrl((rec && (rec.srcThumb || rec.src || rec.srcNormal)) || '');
						const local = this.drawerView === 'local', starred = local || (rec && rec.id != null && this.isLocalFav(rec.id));
						const un = document.createElement('button');
						un.type = 'button';
						un.className = 'pfx-unfav' + (starred ? '' : ' pfx-off');
						un.title = starred ? 'remove from favs' : 'add to localfavs';
						un.textContent = starred ? '★' : '☆';
						const pen = document.createElement('button');
						pen.type = 'button';
						pen.className = 'pfx-rename-btn';
						pen.title = 'rename';
						pen.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M11.6 1.3a1.2 1.2 0 0 1 1.7 0l1.4 1.4a1.2 1.2 0 0 1 0 1.7L5.4 13.7 1.5 14.5l.8-3.9 9.3-9.3zm-.9 2.6-7 7-.4 1.9 1.9-.4 7-7-1.5-1.5z"/></svg>';
						pen.setAttribute('aria-label', 'Rename');
						if (local) tile.append(img, un, pen);
						else if (this.drawerView === '_imported_' || !rec || rec.id == null) tile.append(img);
						else tile.append(img, un);
						const open = this.inFolder && this.folder(this.inFolder);
						if (open && this.added(open, rec)) {
							const out = document.createElement('button');
							out.type = 'button';
							out.className = 'pfx-takeout';
							out.title = 'return home';
							out.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 16.5a7.6 7.6 0 0 1 13.4-6.6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M19.6 5.2l-.5 5.9-5.9-.6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
							tile.appendChild(out);
						}
						frag.appendChild(tile);
					});
					grid.appendChild(frag);
					this.drawerRendered += slice.length;
				},
				getStageRect() {
					const c = window.maker && window.maker.canvas;
					const el = c && (c.upperCanvasEl || c.lowerCanvasEl);
					return el ? el.getBoundingClientRect() : null;
				},
				isPointOverStage(x, y) {
					const r = this.getStageRect();
					return !!(r && r.width && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
				},
				setStageHighlight(on) {
					const c = window.maker && window.maker.canvas;
					const wrap = c && (c.wrapperEl || (c.upperCanvasEl && c.upperCanvasEl.parentNode));
					if (wrap) $(wrap).toggleClass('pfx-drop-target', !!on);
				},
				endDragVisuals(d) {
					if (d && d.$ghost) d.$ghost.remove();
					$('body').removeClass('pfx-dragging');
					if (this.$drawer) this.$drawer.find('.pfx-fdrop').removeClass('pfx-fdrop');
					this.setStageHighlight(false);
					$(this.getInkArea()).removeClass('dragover');
				},
				getInkArea() {
					return document.getElementById('mk-ink-area');
				},
				isPointOverInk(x, y) {
					const el = this.getInkArea();
					if (!el) return false;
					const r = el.getBoundingClientRect();
					return !!(r.width && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
				},
				//picMix keeps its info in maker.stampInfos
				withProxyPreview(rec, fn) {
					const $list = $('#mk-stamps-list');
					if (!$list.length) return false;
					const wasLocal = this.showingLocal;
					let ok = false;
					this.renderingLocal = true;
					try {
						$list.find('.mk-stamp-preview').remove();
						window.maker.displayStamps([{ ...rec }]);
						const preview = $list.find('.mk-stamp-preview').last()[0];
						if (preview) {
							fn(preview);
							ok = true;
						}
					} catch (e) {
						console.error('pictweax: could not hand local favorite to PicMix', e, rec);
					} finally {
						this.renderingLocal = false;
						$list.find('.mk-stamp-preview').remove();
						if (wasLocal) {
							this.showLocal(this.localPage);
						} else if (this.lastShownStamps.length) {
							this.renderingLocal = true;
							try {
								window.maker.displayStamps(this.lastShownStamps);
							} finally {
								this.renderingLocal = false;
							}
						}
					}
					return ok;
				},
				proxyClick(rec) {
					return this.withProxyPreview(rec, (preview) => {
						this.simulateClick(preview.querySelector('img, video') || preview);
					});
				},
				//  onStampDragStart onCanvasDrop onInkAreaDrop onStampDragEnd
				dropFavorite(id, x, y, where) {
					const rec = this.recOf(id);
					const maker = window.maker;
					if (!rec || !maker) return;
					const dropFn = where === 'ink' ? maker.onInkAreaDrop : maker.onCanvasDrop;
					if (typeof maker.onStampDragStart !== 'function' || typeof dropFn !== 'function') {
						console.error('pictweax: PicMix drag functions not found (site may have changed)');
						alert('could not drop that sticker: PicMix\'s drag functions were not found. check the console (F12).');
						return;
					}
					let dragEl = null;
					const started = this.withProxyPreview(rec, (preview) => {
						maker.onStampDragStart({
							target: preview,
							currentTarget: preview,
							dataTransfer: { setData() {}, effectAllowed: 'copy' },
							preventDefault() {},
							stopPropagation() {}
						});
						dragEl = maker.currentDragElement || preview.querySelector('img, video');
					});
					if (!started || !dragEl) {
						alert('could not drop that sticker. check the console (F12) for details.');
						return;
					}
					this.whenLoaded(dragEl, () => {
						const stage = this.getStageRect(), c = window.maker.canvas, el = c && (c.upperCanvasEl || c.lowerCanvasEl);
						const kx = stage && stage.width && el ? el.offsetWidth / stage.width : 1, ky = stage && stage.height && el ? el.offsetHeight / stage.height : 1;
						const fakeEvent = {
							clientX: x,
							clientY: y,
							offsetX: stage ? (x - stage.left) * kx : 0,
							offsetY: stage ? (y - stage.top) * ky : 0,
							preventDefault() {},
							stopPropagation() {},
							dataTransfer: { files: [], getData() { return ''; } }
						};
						try {
							maker.currentDragElement = dragEl;
							if (where === 'ink') maker.onInkAreaDrop(fakeEvent);
							else maker.onCanvasDrop({ e: fakeEvent });
						} catch (e) {
							console.error('pictweax: PicMix drop failed', e);
							alert('could not drop that sticker. check the console (F12) for details.');
						} finally {
							try {
								maker.onStampDragEnd({});
							} catch (e) {
								maker.currentDragElement = null;
							}
						}
					});
				},
				whenLoaded(el, cb) {
					if (!el || el.tagName !== 'IMG' || el.complete) return cb();
					let done = false;
					const finish = () => {
						if (done) return;
						done = true;
						cb();
					};
					el.addEventListener('load', finish, { once: true });
					el.addEventListener('error', finish, { once: true });
					setTimeout(finish, 4000);
				},
				simulateClick(el) {
					const r = el.getBoundingClientRect();
					const base = {
						bubbles: true,
						cancelable: true,
						view: window,
						clientX: r.left + r.width / 2,
						clientY: r.top + r.height / 2,
						button: 0
					};
					const P = window.PointerEvent || window.MouseEvent;
					const ptr = { pointerId: 1, pointerType: 'mouse', isPrimary: true };
					el.dispatchEvent(new P('pointerdown', { ...base, ...ptr, buttons: 1 }));
					el.dispatchEvent(new MouseEvent('mousedown', { ...base, buttons: 1 }));
					el.dispatchEvent(new P('pointerup', { ...base, ...ptr }));
					el.dispatchEvent(new MouseEvent('mouseup', base));
					el.dispatchEvent(new MouseEvent('click', base));
				},
				async onExternalChange() {
					await this.loadLocal();
					this.refreshStars();
					this.drawerRenderedOnce = false;
					if (this.$drawer && this.isDrawerOpen()) this.renderDrawer(false);
				},
				// ---- backup ----
				exportLocal() {
					const data = {
						type: 'pictweax-local-favorites',
						version: 2,
						exported: new Date().toISOString(),
						favorites: Object.fromEntries(this.localMap)
					};
					PicMixMakerExtension.utils.saveText(PicMixMakerExtension.utils.packExport(data), `pictweax-local-favorites-${new Date().toISOString().slice(0, 10)}.json`);
				},
				importLocal(event) {
					const file = event.target.files[0];
					if (!file) return;
					const reader = new FileReader();
					reader.onload = async (e) => {
						try {
							const data = PicMixMakerExtension.utils.readExport(e.target.result);
							const favs = data && data.type === 'pictweax-local-favorites' ? data.favorites : null;
							if (!favs || typeof favs !== 'object') {
								alert('that file is not a pictweax local favorites backup.');
								return;
							}
							const entries = Object.entries(favs).filter(([, rec]) => rec && typeof rec === 'object');
							const fresh = entries.filter(([id]) => !this.localMap.has(id));
							if (!fresh.length) {
								alert('all favorites in that backup are already here.');
								return;
							}
							if (!confirm(`merge ${fresh.length} new favorite(s) into your local favorites? (${entries.length - fresh.length} already present, nothing gets removed)`)) return;
							fresh.forEach(([id, rec]) => {
								PFX_fixRecord(rec);
								this.localMap.set(id, rec);
							});
							await this.saveLocal();
							this.refreshStars();
							alert(`imported ${fresh.length} favorite(s).`);
						} catch (error) {
							alert('error reading file. please make sure it is a valid JSON backup.');
							console.error('pictweax local favorites import error:', error);
						} finally {
							event.target.value = '';
						}
					};
					reader.readAsText(file);
				},
				async clearLocal() {
					const n = this.localMap.size;
					if (!n) return alert('no local favorites to clear.');
					if (!confirm(`delete all ${n} local favorites? export a backup first if you might want them back. this cannot be undone.`)) return;
					this.localMap.clear();
					await this.saveLocal();
					if (this.showingLocal) this.backToSite();
					this.refreshStars();
				}
			},
			folders: {
				ICONS: {
					shut: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.6l2 2.2h8.4A1.5 1.5 0 0 1 21 8.7v9.8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
					open: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18.5v-12A1.5 1.5 0 0 1 4.5 5h4.6l2 2.2h7.4A1.5 1.5 0 0 1 20 8.7V10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3 18.5l2.6-7.3A1.5 1.5 0 0 1 7 10.2h14.1a1 1 0 0 1 .9 1.3l-2.4 7.2a1.5 1.5 0 0 1-1.4 1.3H4.5A1.5 1.5 0 0 1 3 18.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
					add: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.6l2 2.2h8.4A1.5 1.5 0 0 1 21 8.7v9.8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 10.5v6M9 13.5h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
				},
				init() {
					const canvas = window.maker.canvas;
					canvas.on('object:added', () => this.later());
					canvas.on('object:removed', () => this.later());
					['bringForward', 'sendBackwards'].forEach((name, k) => {
						const own = canvas[name];
						canvas[name] = function (obj) {
							const folders = PicMixMakerExtension.features.folders;
							if (obj && obj.type === 'activeSelection') {
								PicMixMakerExtension.features.layerEditor.step(obj.getObjects(), k ? -1 : 1);
								folders.later();
								return this;
							}
							if (obj && folders.any()) return folders.step(obj, k ? -1 : 1);
							const out = own.apply(this, arguments);
							folders.later();
							return out;
						};
					});
					setTimeout(() => this.panel(), 0);
				},
				panel() {
					const canvas = window.maker.canvas, layers = PicMixMakerExtension.features.layerEditor;
					if (!layers.$panel) return;
					$(`<button type="button" id="pfx-new-folder" title="New layer folder">${this.ICONS.add}</button>`).appendTo(layers.$panel.find('#pictweax-layers-panel-header')).on('click', (e) => {
						e.stopPropagation();
						this.create();
					});
					const $list = layers.$panel.find('#pictweax-layers-list');
					const at = (li) => canvas.getObjects()[$(li).data('object-index')];
					$list.on('click', '.pfx-folder-icon', (e) => {
						e.stopPropagation();
						const f = at($(e.currentTarget).closest('li'));
						if (f) {
							f.pfxOpen = !f.pfxOpen;
							layers.update();
						}
					});
					$list.on('pointerdown', 'li', (e) => {
						if (e.button !== 0 || $(e.target).closest('button, input').length) return;
						const obj = at(e.currentTarget);
						if (obj && !obj.pfxLocked) this.press = { li: e.currentTarget, obj, x: e.clientX, y: e.clientY };
					});
					document.addEventListener('pointermove', (e) => this.drag(e, $list));
					document.addEventListener('pointerup', (e) => this.release(e, $list, at));
					document.addEventListener('pointercancel', () => this.release(null, $list, at));
					document.addEventListener('keydown', (e) => e.key === 'Escape' && this.dragging && this.release(null, $list, at));
					$list[0].addEventListener('click', (e) => {
						if (!this.swallow) return;
						this.swallow = false;
						e.stopPropagation();
						e.preventDefault();
					}, true);
				},
				any() {
					return window.maker.canvas.getObjects().some(o => o.isFolder);
				},
				drag(e, $list) {
					const press = this.press;
					if (!press) return;
					if (!this.dragging) {
						if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6) return;
						this.dragging = true;
						$(press.li).addClass('pfx-dragging');
						document.body.classList.add('pfx-layer-dragging');
						this.$tag = $('<div id="pfx-drag-tag">').text(press.obj.isFolder ? (press.obj.pfxName || 'Folder') : PicMixMakerExtension.features.layerEditor.getObjectName(press.obj)).appendTo('body');
					}
					e.preventDefault();
					this.$tag.css({ left: e.clientX + 8, top: e.clientY + 6 });
					$list.find('.pfx-drop-above, .pfx-drop-below, .pfx-drop-into').removeClass('pfx-drop-above pfx-drop-below pfx-drop-into');
					const hit = document.elementFromPoint(e.clientX, e.clientY), li = hit && hit.closest && hit.closest('#pictweax-layers-list li');
					if (li && li !== press.li) {
						const r = li.getBoundingClientRect(), y = (e.clientY - r.top) / r.height;
						if ($(li).hasClass('pfx-folder-row') && !press.obj.isFolder) $(li).addClass(y < 1 / 3 ? 'pfx-drop-above' : y < 2 / 3 ? 'pfx-drop-into' : 'pfx-drop-into pfx-drop-below');
						else $(li).addClass(y > 0.5 ? 'pfx-drop-below' : 'pfx-drop-above');
					}
					const box = $list[0].getBoundingClientRect();
					if (e.clientY < box.top + 20) $list[0].scrollTop -= 8;
					else if (e.clientY > box.bottom - 20) $list[0].scrollTop += 8;
				},
				release(e, $list, at) {
					const press = this.press, was = this.dragging;
					this.press = null;
					this.dragging = false;
					if (!was) return;
					const $to = $list.find('.pfx-drop-above, .pfx-drop-below, .pfx-drop-into').first(), low = $to.hasClass('pfx-drop-below'), into = $to.hasClass('pfx-drop-into'), target = $to.length && e ? at($to[0]) : null;
					$list.find('.pfx-drop-above, .pfx-drop-below, .pfx-drop-into, .pfx-dragging').removeClass('pfx-drop-above pfx-drop-below pfx-drop-into pfx-dragging');
					document.body.classList.remove('pfx-layer-dragging');
					if (this.$tag) this.$tag.remove();
					this.swallow = true;
					setTimeout(() => { this.swallow = false; }, 0);
					if (target && press.obj !== target) this.drop(press.obj, target, low, into);
				},
				folderOf(o) {
					return o && o.pfxFolder ? window.maker.canvas.getObjects().find(f => f.isFolder && f.pfxFolderId === o.pfxFolder) : null;
				},
				members(f) {
					return window.maker.canvas.getObjects().filter(o => !o.isFolder && o.pfxFolder === f.pfxFolderId);
				},
				unit(o) {
					if (o.isFolder) return this.members(o).concat(o);
					const f = this.folderOf(o);
					return f ? this.members(f).concat(f) : [o];
				},
				later() {
					clearTimeout(this.wait);
					this.wait = setTimeout(() => this.tidy(), 0);
				},
				tidy() {
					const canvas = window.maker.canvas, objs = canvas.getObjects(), ids = new Set(objs.filter(o => o.isFolder).map(f => f.pfxFolderId));
					objs.forEach(o => { if (o.pfxFolder && (o.isFolder || !ids.has(o.pfxFolder))) delete o.pfxFolder; });
					if (!ids.size) return;
					const out = [];
					objs.forEach(o => {
						if (o.pfxFolder) return;
						if (o.isFolder) out.push(...objs.filter(m => m.pfxFolder === o.pfxFolderId));
						out.push(o);
					});
					if (out.every((o, i) => o === objs[i])) return;
					this.order(out);
				},
				order(list) {
					const canvas = window.maker.canvas;
					canvas._objects = list;
					canvas.requestRenderAll();
					const layers = PicMixMakerExtension.features.layerEditor;
					if (layers.$panel) layers.update();
				},
				step(obj, dir) {
					const objs = window.maker.canvas.getObjects().slice(), block = obj.isFolder ? this.unit(obj) : [obj];
					const lo = objs.indexOf(block[0]), hi = objs.indexOf(block[block.length - 1]);
					if (!obj.isFolder && obj.pfxFolder) {
						const m = this.members(this.folderOf(obj)), k = m.indexOf(obj), next = m[k + dir];
						if (!next) return obj;
						const a = objs.indexOf(obj), b = objs.indexOf(next);
						objs[a] = next;
						objs[b] = obj;
						this.order(objs);
						window.maker.canvas.fire('object:modified', { target: obj });
						return obj;
					}
					const near = objs[dir > 0 ? hi + 1 : lo - 1];
					if (!near || near.isDrawingBackground) return obj;
					const past = this.unit(near), rest = objs.filter(o => !block.includes(o));
					const edge = rest.indexOf(dir > 0 ? past[past.length - 1] : past[0]);
					rest.splice(dir > 0 ? edge + 1 : edge, 0, ...block);
					this.order(rest);
					window.maker.canvas.fire('object:modified', { target: obj });
					return obj;
				},
				drop(dragged, target, below, into) {
					const objs = window.maker.canvas.getObjects();
					if (dragged.isFolder) {
						const block = this.unit(dragged);
						if (block.includes(target)) return;
						const past = this.unit(target), rest = objs.filter(o => !block.includes(o));
						const edge = rest.indexOf(below ? past[0] : past[past.length - 1]);
						rest.splice(below ? edge : edge + 1, 0, ...block);
						this.order(rest);
					} else {
						const rest = objs.filter(o => o !== dragged);
						let at;
						if (target.isFolder && !into) {
							delete dragged.pfxFolder;
							at = rest.indexOf(target) + 1;
						} else if (target.isFolder) {
							dragged.pfxFolder = target.pfxFolderId;
							const m = this.members(target).filter(o => o !== dragged);
							at = below && m.length ? rest.indexOf(m[0]) : rest.indexOf(target);
						} else {
							if (target.pfxFolder) dragged.pfxFolder = target.pfxFolder;
							else delete dragged.pfxFolder;
							at = rest.indexOf(target) + (below ? 0 : 1);
						}
						rest.splice(at, 0, dragged);
						this.order(rest);
						this.tidy();
					}
					window.maker.canvas.fire('object:modified', { target: dragged });
				},
				create() {
					const canvas = window.maker.canvas, objs = canvas.getObjects(), active = canvas.getActiveObject();
					const n = objs.filter(o => o.isFolder).length + 1;
					const f = new fabric.PfxFolder({ pfxFolderId: Math.random().toString(36).slice(2, 10), pfxName: 'Folder ' + n, pfxOpen: true });
					const base = active && active.type !== 'activeSelection' && objs.includes(active) ? this.unit(active) : null;
					canvas.insertAt(f, base ? objs.indexOf(base[base.length - 1]) + 1 : objs.length);
					canvas.fire('object:modified', { target: f });
				},
				rename(f, span) {
					if (!f || !f.isFolder) return;
					const $in = $('<input type="text" class="pfx-folder-rename" maxlength="40">').val(f.pfxName || '');
					$(span).replaceWith($in);
					$in.trigger('focus').trigger('select');
					let done = false;
					const finish = (keep) => {
						if (done) return;
						done = true;
						const v = $in.val().trim();
						if (keep && v) f.pfxName = v;
						window.maker.canvas.fire('object:modified', { target: f });
						PicMixMakerExtension.features.layerEditor.update();
					};
					$in.on('keydown', (e) => {
						e.stopPropagation();
						if (e.key === 'Enter') finish(true);
						else if (e.key === 'Escape') finish(false);
					}).on('blur', () => finish(true)).on('click mousedown dblclick', (e) => e.stopPropagation());
				},
				click(f, e) {
					const name = $(e.target).closest('.layer-name-span').length, last = this.lastClick;
					this.lastClick = name ? { f, t: Date.now() } : null;
					if (name && last && last.f === f && Date.now() - last.t < 500) {
						this.lastClick = null;
						const objs = window.maker.canvas.getObjects();
						const span = PicMixMakerExtension.features.layerEditor.$panel.find('li.pfx-folder-row').filter((i, li) => objs[$(li).data('object-index')] === f).find('.layer-name-span')[0];
						return span && this.rename(f, span);
					}
					this.pick(f, e.shiftKey);
				},
				pick(f, add) {
					const canvas = window.maker.canvas, m = this.members(f).filter(o => !o.pfxLocked);
					if (!m.length) return;
					const now = add ? canvas.getActiveObjects().filter(o => !m.includes(o)).concat(m) : m;
					canvas.discardActiveObject();
					canvas.setActiveObject(now.length === 1 ? now[0] : new fabric.ActiveSelection(now, { canvas }));
					canvas.requestRenderAll();
				},
				lockAll(f) {
					const layers = PicMixMakerExtension.features.layerEditor, m = this.members(f);
					if (!m.length) return;
					const lock = m.some(o => !o.pfxLocked);
					m.forEach(o => !!o.pfxLocked !== lock && layers.toggleLock(o));
				},
				row(f, index, active) {
					const m = this.members(f), sel = active ? (active.type === 'activeSelection' ? active.getObjects() : [active]) : [];
					const locked = m.length > 0 && m.every(o => o.pfxLocked), on = m.length > 0 && m.every(o => sel.includes(o));
					const $li = $('<li class="pfx-folder-row">').data('object-index', index).toggleClass('active', on);
					if (m.length && m.every(o => o.visible === false)) $li.addClass('pfx-hidden-layer');
					$li.append($(`<button type="button" class="pfx-folder-icon" title="${f.pfxOpen ? 'Close folder' : 'Open folder'}">${f.pfxOpen ? this.ICONS.open : this.ICONS.shut}</button>`));
					$li.append($('<span>').addClass('layer-name-span').text(f.pfxName || 'Folder').attr('title', (f.pfxName || 'Folder') + ' (double-click to rename)'));
					$li.append(PicMixMakerExtension.features.layerEditor.lockButton(locked));
					$li.append($(`<div class="layer-controls"><button class="layer-control-btn" data-action="bringForward" title="Move folder up">&#9650;</button><button class="layer-control-btn" data-action="sendBackward" title="Move folder down">&#9660;</button><button class="layer-control-btn" data-action="remove" title="Delete folder (keeps the layers)" style="background: indianred;">&#x2715;</button></div>`));
					return $li;
				},
				exporting(make) {
					const list = window.maker.canvas.getObjects().filter(o => o.isFolder);
					list.forEach(f => { f.excludeFromExport = false; });
					if (fabric.Sprite) fabric.Sprite.pfxPack = true;
					try {
						return make();
					} finally {
						if (fabric.Sprite) fabric.Sprite.pfxPack = false;
						list.forEach(f => { f.excludeFromExport = true; });
					}
				}
			},
			layerEditor: {
				$panel: null,
				currentStyle: null,
				debouncedUpdate: null,
				init() {
					if (!PicMixMakerExtension.settings.get('layerEditor')) return;
					this.buildPanel();
					this.currentStyle = PicMixMakerExtension.settings.get('layerWindowStyle');
					this.debouncedUpdate = PicMixMakerExtension.utils.debounce(this.update.bind(this), 250);
					this.setupCanvasEventHandlers();
					this.setupArrowKeys();
					this.setupLocks();
					window.updateLayerManagerPanel = this.update.bind(this);
				},
				buildPanel() {
					this.$panel = $(`<div id="pictweax-layers-panel"><div id="pictweax-layers-panel-header"><h3>Layers</h3></div><ul id="pictweax-layers-list"></ul></div>`).addClass('expanded').appendTo('body');
					this.$fold = $('<button type="button" id="pfx-layers-fold"></button>').appendTo(this.$panel.find('#pictweax-layers-panel-header'));
					this.$panel.on('click', '#pictweax-layers-panel-header', () => {
						if (!document.documentElement.classList.contains('pfx-big') || !this.$panel.hasClass('mode-floating')) return;
						PicMixMakerExtension.settings.set('layersFolded', !PicMixMakerExtension.settings.get('layersFolded'));
						this.fold();
					});
					this.fold();
					this.$panel.on('mousedown', '#pictweax-layers-list li', (e) => e.shiftKey && e.preventDefault());
					this.$panel.on('click', '#pictweax-layers-list li', (e) => {
						if ($(e.target).closest('.layer-control-btn, .stamp-favorite-button, .pfx-lock-btn, .pfx-merge-btn, .pfx-folder-icon, .pfx-folder-rename').length) {
							return;
						}
						if ($(e.currentTarget).hasClass('pfx-folder-row')) return PicMixMakerExtension.features.folders.click(window.maker.canvas.getObjects()[$(e.currentTarget).data('object-index')], e);
						const canvas = window.maker.canvas;
						const clickedIndex = $(e.currentTarget).data('object-index');
						const clickedObj = canvas.getObjects()[clickedIndex];
						if (!clickedObj || clickedObj.pfxLocked) return;
						const activeObjects = canvas.getActiveObjects();
						if (e.shiftKey) {
							const all = canvas.getObjects();
							const newSelection = (activeObjects.includes(clickedObj) ? activeObjects.filter(obj => obj !== clickedObj) : [...activeObjects, clickedObj]).sort((a, b) => all.indexOf(a) - all.indexOf(b));
							canvas.discardActiveObject();
							if (newSelection.length === 1) {
								canvas.setActiveObject(newSelection[0]);
							} else if (newSelection.length > 1) {
								canvas.setActiveObject(new fabric.ActiveSelection(newSelection, {
									canvas: canvas
								}));
							}
						} else {
							canvas.setActiveObject(clickedObj);
						}
						canvas.requestRenderAll();
					});
					this.$eye = $(`<button type="button" id="pfx-eye-btn" title="Hide / Show">
						<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>
					</button>`).appendTo('body');
					this.$eye.on('mousedown pointerdown', (e) => e.stopPropagation());
					this.$eye.on('click', (e) => {
						e.preventDefault();
						e.stopPropagation();
						this.toggleVisibility();
					});
					this.$panel.find('#pictweax-layers-list').on('scroll', () => {
						this.positionEye();
						this.paintBar();
					});
					this.bigBar();
					$(window).on('resize', PicMixMakerExtension.utils.debounce(() => this.positionEye(), 60));
					this.$panel.on('click', '.pfx-merge-btn', (e) => {
						e.preventDefault();
						e.stopPropagation();
						const obj = window.maker.canvas.getObjects()[$(e.currentTarget).closest('li').data('object-index')];
						if (obj) PicMixMakerExtension.features.imageMask.merge(obj);
					});
					this.$panel.on('click', '.pfx-lock-btn', (e) => {
						e.preventDefault();
						e.stopPropagation();
						const obj = window.maker.canvas.getObjects()[$(e.currentTarget).closest('li').data('object-index')];
						if (obj && obj.isFolder) PicMixMakerExtension.features.folders.lockAll(obj);
						else if (obj) this.toggleLock(obj);
					});
					this.$panel.on('click', '.layer-control-btn', (e) => {
						const $btn = $(e.currentTarget);
						const action = $btn.data('action');
						const index = $btn.closest('li').data('object-index');
						const obj = window.maker.canvas.getObjects()[index];
						if (!obj || obj.pfxLocked) return;
						if (action === 'alpha-clip') {
							window.maker.canvas.setActiveObject(obj);
							if (obj._pfxCutter || (obj._pfxMask && !obj._clippingSource)) PicMixMakerExtension.features.imageMask.toggle();
							else PicMixMakerExtension.features.alphaClip.toggle();
						} else if (action === 'bringForward' || action === 'sendBackward') {
							const picked = window.maker.canvas.getActiveObjects();
							this.step(picked.length > 1 && picked.includes(obj) ? picked : [obj], action === 'bringForward' ? 1 : -1);
						} else if (action === 'remove') {
							window.maker.canvas.remove(obj);
						}
						this.update();
					});
				},
				blank(ctx) {
					const d = ctx.getImageData(0, 0, 60, 60).data;
					for (let i = 3; i < d.length; i += 4) if (d[i]) return false;
					return true;
				},
				step(list, dir) {
					const canvas = window.maker.canvas, at = (o) => canvas.getObjects().indexOf(o), stuck = new Set();
					list.filter(o => at(o) >= 0).sort((a, b) => (at(b) - at(a)) * dir).forEach(o => {
						const next = canvas.getObjects()[at(o) + dir];
						if (o.pfxLocked || !next || next.isDrawingBackground || stuck.has(next)) return stuck.add(o);
						if (dir > 0) canvas.bringForward(o);
						else canvas.sendBackwards(o);
					});
					canvas.requestRenderAll();
				},
				setupCanvasEventHandlers() {
					const immediateUpdateEvents = ['object:added', 'selection:created', 'selection:updated', 'selection:cleared', 'object:removed', 'object:modified'];
					const debouncedUpdateEvents = ['object:scaling', 'object:moving', 'object:rotating'];
					immediateUpdateEvents.forEach(event => window.maker.canvas.on(event, (e) => {
						if (e && e.target && event === 'object:modified') {
							delete e.target.__pictweax_thumb_cache;
						}
						if (this.$panel && (this.$panel.hasClass('expanded') || this.$panel.hasClass('is-visible'))) {
							this.update();
						}
					}));
					// PicMix Forward / Backward pings things properly
					const canvas = window.maker.canvas;
					let order = canvas.getObjects().slice();
					const check = () => {
						const objs = canvas.getObjects();
						if (objs.length === order.length && objs.every((o, i) => o === order[i])) return;
						order = objs.slice();
						if (this.$panel && (this.$panel.hasClass('expanded') || this.$panel.hasClass('is-visible'))) this.update();
					};
					const moveTo = canvas.moveTo;
					canvas.moveTo = function(obj, index) {
						const top = this.getObjects().length - 1;
						return moveTo.call(this, obj, Number.isFinite(index) ? Math.max(0, Math.min(top, index)) : index);
					};
					['moveTo', 'bringForward', 'sendBackwards', 'bringToFront', 'sendToBack'].forEach(name => {
						const own = canvas[name];
						if (typeof own === 'function') canvas[name] = function() {
							const out = own.apply(this, arguments);
							check();
							return out;
						};
					});
					$(document).on('click', '#mk-forward-panel-button, #mk-backward-panel-button', () => requestAnimationFrame(check));
					document.addEventListener('click', (e) => {
						const btn = e.target && e.target.closest && e.target.closest('#mk-backward-panel-button');
						const picked = canvas.getActiveObjects();
						if (!btn || picked.length < 2 || btn.classList.contains('disabled')) return;
						e.preventDefault();
						e.stopImmediatePropagation();
						this.step(picked, -1);
						if (typeof window.maker.updatePanel === 'function') window.maker.updatePanel();
						check();
					}, true);
					debouncedUpdateEvents.forEach(event => window.maker.canvas.on(event, (e) => {
						if (e && e.target) {
							delete e.target.__pictweax_thumb_cache;
						}
						if (this.$panel && (this.$panel.hasClass('expanded') || this.$panel.hasClass('is-visible'))) {
							this.debouncedUpdate();
						}
					}));
				},
				// nudge
				setupArrowKeys() {
					const DIRS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
					const step = { normal: 1, shift: 10 }; // updated to PicMix own
					let fromLayers = false, before = null, saveTimer = null;
					document.addEventListener('pointerdown', (e) => {
						fromLayers = !!(e.target && e.target.closest && e.target.closest('#pictweax-layers-panel, #pfx-eye-btn'));
					}, true);
					const nudgeable = (e) => {
						if (!DIRS[e.key] || e.ctrlKey || e.metaKey || e.altKey) return null;
						if ($(e.target).is('input, textarea, select, [contenteditable], [contenteditable] *')) return null;
						const obj = window.maker.canvas.getActiveObject();
						return obj && !obj.isEditing ? obj : null;
					};
					window.addEventListener('keydown', (e) => {
						const obj = nudgeable(e);
						before = obj ? { obj, left: obj.left, top: obj.top } : null;
					}, true);
					window.addEventListener('keydown', (e) => {
						const b = before;
						before = null;
						if (!b || nudgeable(e) !== b.obj) return;
						const moved = Math.abs(b.obj.left - b.left) + Math.abs(b.obj.top - b.top);
						if (moved > 0) {
							step[e.shiftKey ? 'shift' : 'normal'] = moved;
							b.obj.setCoords();
							window.maker.canvas.fire('object:moving', { target: b.obj });
							window.maker.canvas.requestRenderAll();
							return;
						}
						if (!fromLayers || e.defaultPrevented) return;
						e.preventDefault();
						const [dx, dy] = DIRS[e.key];
						const n = step[e.shiftKey ? 'shift' : 'normal'];
						const canvas = window.maker.canvas;
						b.obj.set({ left: b.obj.left + dx * n, top: b.obj.top + dy * n });
						b.obj.setCoords();
						canvas.fire('object:moving', { target: b.obj });
						canvas.requestRenderAll();
						clearTimeout(saveTimer);
						saveTimer = setTimeout(() => {
							canvas.fire('object:modified', { target: b.obj });
							PicMixMakerExtension.utils.history();
						}, 400);
					});
				},
				MERGE_ICON: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v14M5.5 11.5 12 18l6.5-6.5" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
				// ---- lock a layer ----
				LOCK_ICONS: {
					open: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.5 11V7.5a3.5 3.5 0 0 1 6.8-1.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
					shut: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor" stroke="currentColor" stroke-width="2"/><path d="M8.5 11V7.5a3.5 3.5 0 0 1 7 0V11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
					peek: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.5 11V7.5a3.5 3.5 0 0 1 7 0V11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
				},
				lockButton(locked) {
					return $('<button type="button" class="pfx-lock-btn"></button>')
						.html(locked ? this.LOCK_ICONS.shut : `<span class="pfx-lock-now">${this.LOCK_ICONS.open}</span><span class="pfx-lock-peek">${this.LOCK_ICONS.peek}</span>`)
						.attr('title', locked ? 'Unlock layer' : 'Lock layer')
						.toggleClass('pfx-is-locked', locked);
				},
				setupLocks() {
					const canvas = window.maker.canvas;
					const baseToObject = fabric.Object.prototype.toObject;
					fabric.Object.prototype.toObject = function(propertiesToInclude) {
						const out = baseToObject.call(this, propertiesToInclude);
						if (this.pfxLocked) out.pfxLocked = true;
						return out;
					};
					canvas.on('object:added', (e) => {
						if (e.target && e.target.pfxLocked) this.applyLock(e.target);
					});
					canvas.getObjects().forEach(o => o.pfxLocked && this.applyLock(o));
					const guard = () => this.dropLockedFromSelection();
					canvas.on('selection:created', guard);
					canvas.on('selection:updated', guard);
					const reassert = () => canvas.getObjects().forEach(o => {
						if (o.pfxLocked && (o.selectable || o.evented)) this.applyLock(o);
					});
					const wrap = canvas.wrapperEl || (canvas.upperCanvasEl && canvas.upperCanvasEl.parentNode);
					if (wrap) {
						wrap.addEventListener('pointerdown', reassert, true);
						wrap.addEventListener('mousedown', reassert, true);
						wrap.addEventListener('touchstart', reassert, { capture: true, passive: true });
					}
				},
				applyLock(obj) {
					if (obj.pfxLocked) {
						if (!obj.__pfxUnlocked) obj.__pfxUnlocked = { selectable: obj.selectable !== false, evented: obj.evented !== false };
						obj.selectable = false;
						obj.evented = false;
					} else if (obj.__pfxUnlocked) {
						obj.selectable = obj.__pfxUnlocked.selectable;
						obj.evented = obj.__pfxUnlocked.evented;
						delete obj.__pfxUnlocked;
					}
				},
				dropLockedFromSelection() {
					const canvas = window.maker.canvas;
					const a = canvas.getActiveObject();
					if (!a) return;
					if (a.type === 'activeSelection') {
						const all = a.getObjects(), keep = all.filter(o => !o.pfxLocked);
						if (keep.length === all.length) return;
						canvas.discardActiveObject();
						if (keep.length === 1) canvas.setActiveObject(keep[0]);
						else if (keep.length > 1) canvas.setActiveObject(new fabric.ActiveSelection(keep, { canvas }));
						canvas.requestRenderAll();
					} else if (a.pfxLocked) {
						canvas.discardActiveObject();
						canvas.requestRenderAll();
					}
				},
				toggleLock(obj) {
					const canvas = window.maker.canvas;
					obj.pfxLocked = !obj.pfxLocked;
					if (!obj.pfxLocked) delete obj.pfxLocked;
					this.applyLock(obj);
					if (obj.pfxLocked) this.dropLockedFromSelection();
					canvas.requestRenderAll();
					PicMixMakerExtension.utils.history();
					this.update();
				},
				getObjectName(object) {
					if (object.pfxText) return object.pfxText;
					if (object.isType('image') || object.isType('sprite')) {
						const infos = window.maker.stampInfos || [];
						const stampInfo = infos.find(info => info.element === object._originalElement) || (object.stampId != null ? infos.find(info => info.name && String(info.id) === String(object.stampId)) : null);
						if (stampInfo && stampInfo.name) return stampInfo.name;
						if (object.pfxStampName) return object.pfxStampName;
						return object.isType('sprite') ? 'Animated Stamp' : 'Stamp';
					}
					if (object.isText) return object.getObjects('text')[0].text;
					if (object.isFolder) return object.pfxName || 'Folder';
					return object.type || 'Object';
				},
				update() {
					if (!this.$panel) return;
					const $list = this.$panel.find('#pictweax-layers-list');
					const scrollTop = $list.scrollTop();
					$list.empty();
					const objects = window.maker.canvas.getObjects().slice().reverse();
					const activeObject = window.maker.canvas.getActiveObject();
					const folders = PicMixMakerExtension.features.folders;
					objects.forEach(obj => {
						if (obj.isDrawingBackground) return;
						const index = window.maker.canvas.getObjects().indexOf(obj);
						if (obj.isFolder) return $list.append(folders.row(obj, index, activeObject));
						const home = obj.pfxFolder && folders.folderOf(obj);
						if (home && !home.pfxOpen) return;
						const $li = $('<li>').data('object-index', index).toggleClass('pfx-in-folder', !!home);
						const isActive = obj === activeObject || (activeObject && activeObject.type === 'activeSelection' && activeObject.contains(obj));
						if (isActive) {
							$li.addClass('active');
							delete obj.__pictweax_thumb_cache;
						}
						if (obj.visible === false) $li.addClass('pfx-hidden-layer').attr('title', 'Hidden layer. Use the eye button to show it again');
						const $img = $('<img draggable="false">').addClass('layer-thumbnail');
						if (obj._pfxCutter && PicMixMakerExtension.features.imageMask.canMerge(obj)) $li.append($('<span class="pfx-thumb">').append($img, $(`<button type="button" class="pfx-merge-btn" title="Merge image with parent">${this.MERGE_ICON}</button>`)));
						else $li.append($img);
						if (obj.isType('sprite') && !isActive && obj.__pictweax_thumb_cache) {
							$img.attr('src', obj.__pictweax_thumb_cache);
						} else if (obj.__pfxThumb && window.maker.canvas._currentTransform) {
							$img.attr('src', obj.__pfxThumb);
						} else {
							const thumbCanvas = document.createElement('canvas');
							thumbCanvas.width = 60;
							thumbCanvas.height = 60;
							const thumbCtx = thumbCanvas.getContext('2d');
							// clipping fixes
							const clip = obj.clipPath, held = obj._pfxHeldClip, fade = obj.opacity;
							obj.clipPath = null;
							obj._pfxHeldClip = null;
							if (obj._pfxCutter) obj.opacity = 1;
							obj.dirty = true;
							try {
								obj.cloneAsImage(cloned => {
									const scale = Math.min(60 / cloned.width, 60 / cloned.height);
									if (obj._pfxCutter) {
										thumbCtx.fillStyle = '#3a3a3a';
										thumbCtx.fillRect(0, 0, 60, 60);
										thumbCtx.globalCompositeOperation = 'destination-out';
										thumbCtx.drawImage(cloned.getElement(), 0, 0, cloned.width, cloned.height, (60 - cloned.width * scale) / 2, (60 - cloned.height * scale) / 2, cloned.width * scale, cloned.height * scale);
									} else thumbCtx.drawImage(cloned.getElement(), 0, 0, cloned.width, cloned.height, 0, 0, cloned.width * scale, cloned.height * scale);
									const dataUrl = thumbCanvas.toDataURL();
									$img.attr('src', dataUrl);
									if (!obj._pfxCutter && this.blank(thumbCtx)) {
										obj.__pfxThumbTries = (obj.__pfxThumbTries || 0) + 1;
										if (obj.__pfxThumbTries <= 12) setTimeout(() => window.maker.canvas.getObjects().includes(obj) && this.update(), 250);
										return;
									}
									obj.__pfxThumbTries = 0;
									obj.__pfxThumb = dataUrl;
									if (obj.isType('sprite')) {
										obj.__pictweax_thumb_cache = dataUrl;
									}
								});
							} finally {
								obj.clipPath = clip;
								obj._pfxHeldClip = held;
								obj.opacity = fade;
								if (obj._cacheCanvas) obj._cacheCanvas = obj._cacheContext = null;
								obj.dirty = true;
							}
						}
						$li.append($('<span>').addClass('layer-name-span').text(this.getObjectName(obj)).attr('title', this.getObjectName(obj)));
						if (obj.pfxLocked) $li.addClass('pfx-locked').attr('title', 'Locked layer: it can\'t be selected, moved up or down, or removed. Click the lock to unlock it.');
						$li.append(this.lockButton(!!obj.pfxLocked));
						const alphaClipButtonHTML = document.body.dataset.pictweaxPluginActive === 'true' ? `<button class="layer-control-btn" data-action="alpha-clip" title="Toggle Alpha Clip" style="background: ${obj._pfxCutter || (obj._clippingSource && (obj.clipPath || obj._pfxHeldClip)) ? '#d6337f' : obj._pfxMask ? '#426ae3' : obj.clipPath || obj._pfxHeldClip ? '#d6337f' : 'var(--pfx-hover, #555)'};">&#x2702;</button>` : '';
						const $controls = $(`<div class="layer-controls"> ${alphaClipButtonHTML} <button class="layer-control-btn" data-action="bringForward" title="Bring Forward">&#9650;</button><button class="layer-control-btn" data-action="sendBackward" title="Send Backward">&#9660;</button><button class="layer-control-btn" data-action="remove" title="Delete Layer" style="background: indianred;">&#x2715;</button></div>`);
						$li.append($controls);
						$list.append($li);
					});
					$list.scrollTop(scrollTop);
					this.positionEye();
					document.dispatchEvent(new CustomEvent('layerPanelUpdated'));
				},
				// ---- eye button hide/show ----
				selectedLayers() {
					const c = window.maker && window.maker.canvas;
					if (!c) return [];
					return c.getActiveObjects().filter(o => o && !o.isDrawingBackground);
				},
				toggleVisibility() {
					const objs = this.selectedLayers();
					if (!objs.length) return;
					const show = objs.every(o => o.visible === false);
					const canvas = window.maker.canvas;
					const mask = PicMixMakerExtension.features.imageMask;
					objs.forEach(o => {
						if (!show && o._pfxCutter) {
							o._pfxWasCutting = mask.targetsOf(o);
							mask.release(o);
						} else if (show && o._pfxWasCutting) mask.reapply(o);
					});
					objs.forEach(o => {
						o.set('visible', show);
						delete o.__pictweax_thumb_cache;
					});
					canvas.requestRenderAll();
					canvas.fire('object:modified', { target: canvas.getActiveObject() || objs[0] });
					this.update();
				},
				fold() {
					const folded = !!PicMixMakerExtension.settings.get('layersFolded');
					this.$panel.toggleClass('pfx-folded', folded);
					this.$fold.html(folded ? '&#9660;' : '&#9650;').attr('title', folded ? 'Show layers' : 'Hide layers');
					this.positionEye();
				},
				bigBar() {
					const list = this.$panel.find('#pictweax-layers-list')[0];
					const bar = this.bar = $('<div id="pfx-layers-bar"><div class="pfx-thumb"></div></div>').insertAfter(list)[0], thumb = bar.firstChild;
					const paint = PicMixMakerExtension.utils.debounce(() => this.paintBar(), 30);
					new MutationObserver(paint).observe(list, { childList: true, subtree: true });
					new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
					new MutationObserver(paint).observe(this.$panel[0], { attributes: true, attributeFilter: ['class', 'style'] });
					$(window).on('resize', paint);
					list.addEventListener('mouseenter', () => this.paintBar());
					const travel = () => (list.scrollHeight - list.clientHeight) / Math.max(1, list.clientHeight - 4 - thumb.offsetHeight);
					thumb.addEventListener('pointerdown', (e) => {
						e.preventDefault();
						e.stopPropagation();
						thumb.setPointerCapture(e.pointerId);
						bar.classList.add('pfx-drag');
						const y0 = e.clientY, top0 = list.scrollTop, k = travel(), z = list.getBoundingClientRect().height / (list.offsetHeight || 1) || 1;
						const move = (ev) => { list.scrollTop = top0 + (ev.clientY - y0) / z * k; };
						const up = () => {
							bar.classList.remove('pfx-drag');
							thumb.removeEventListener('pointermove', move);
							thumb.removeEventListener('pointerup', up);
							thumb.removeEventListener('pointercancel', up);
						};
						thumb.addEventListener('pointermove', move);
						thumb.addEventListener('pointerup', up);
						thumb.addEventListener('pointercancel', up);
					});
					bar.addEventListener('pointerdown', (e) => {
						if (e.target !== bar) return;
						e.preventDefault();
						const r = thumb.getBoundingClientRect();
						list.scrollTop += (e.clientY < r.top ? -1 : 1) * list.clientHeight * 0.9;
					});
					this.paintBar();
				},
				paintBar() {
					const bar = this.bar, list = bar && bar.previousElementSibling;
					if (!bar || !list) return;
					const need = document.documentElement.classList.contains('pfx-big') && list.offsetParent && list.scrollHeight > list.clientHeight + 1;
					bar.classList.toggle('pfx-need', !!need);
					if (!need) return;
					const h = list.clientHeight, inner = h - 4, th = Math.max(36, inner * h / list.scrollHeight);
					bar.style.top = list.offsetTop + 'px';
					bar.style.left = list.offsetLeft + list.offsetWidth - 12 + 'px';
					bar.style.height = h + 'px';
					bar.firstChild.style.height = th + 'px';
					bar.firstChild.style.transform = `translateY(${list.scrollTop / (list.scrollHeight - h) * (inner - th)}px)`;
				},
				positionEye() {
					const $eye = this.$eye;
					if (!$eye || !this.$panel) return;
					const hide = () => {
						$eye.removeClass('pfx-show');
						this.$panel.find('li.pfx-eye-room').removeClass('pfx-eye-room');
					};
					const objs = this.selectedLayers();
					const $row = this.$panel.find('#pictweax-layers-list li.active').first();
					if (!objs.length || !$row.length || !this.$panel.is(':visible') || !$row.is(':visible')) return hide();
					const list = this.$panel.find('#pictweax-layers-list')[0];
					const lr = list.getBoundingClientRect(), rr = $row[0].getBoundingClientRect(), pr = this.$panel[0].getBoundingClientRect();
					const mid = rr.top + rr.height / 2;
					if (mid < lr.top || mid > lr.bottom) return hide();
					const allHidden = objs.every(o => o.visible === false);
					$eye.toggleClass('pfx-is-hidden', allHidden);
					$eye.attr('title', allHidden ? 'Show layer' : 'Hide layer');
					const big = document.documentElement.classList.contains('pfx-big'), size = big ? 42 : 30, gap = 8;
					if (pr.left - size - gap >= 4) {
						this.$panel.find('li.pfx-eye-room').removeClass('pfx-eye-room');
						$eye.removeClass('pfx-inline').css({
							left: pr.left + window.scrollX - size - gap,
							top: mid + window.scrollY - size / 2
						});
					} else {
						this.$panel.find('li.pfx-eye-room').not($row).removeClass('pfx-eye-room');
						$row.addClass('pfx-eye-room');
						const r2 = $row[0].getBoundingClientRect();
						$eye.addClass('pfx-inline').css({
							left: r2.left + window.scrollX + 5,
							top: r2.top + r2.height / 2 + window.scrollY - (big ? 15.5 : 11)
						});
					}
					$eye.addClass('pfx-show');
				},
				toggle() {
					this.$panel.toggleClass('is-visible');
					if (this.$panel.hasClass('is-visible')) this.update();
					else this.positionEye();
				},
				show() {
					this.$panel.addClass('is-visible');
					this.update();
				},
				hide() {
					this.$panel.removeClass('is-visible');
					this.positionEye();
				},
				setStyle(style) {
					const PME = PicMixMakerExtension;
					if (!this.$panel) return;
					const previousStyle = this.currentStyle;
					if (PME.settings.get('layerEditor')) {
						PME.ui.$layerPanelButton.toggle(style === 'bottom');
					}
					this.$panel.detach();
					this.$panel.removeClass('mode-floating mode-side mode-bottom');
					$('#app-container').removeClass('layers-bottom-mode layers-side-mode');
					PME.ui.$rightPanelToggle.hide();
					$('#mk-right-panel').removeClass('show-tools show-layers');
					switch (style) {
						case 'side':
							this.$panel.addClass('mode-side').appendTo('#mk-right-panel');
							$('#app-container').addClass('layers-side-mode');
							PME.ui.$rightPanelToggle.show();
							$('#mk-right-panel').addClass('show-tools');
							PME.ui.$rightPanelToggle.find('button').removeClass('active');
							PME.ui.$rightPanelToggle.find('button[data-view="tools"]').addClass('active');
							this.show();
							break;
						case 'bottom':
							this.$panel.addClass('mode-bottom').appendTo('#mk-container');
							$('#app-container').addClass('layers-bottom-mode');
							this.show();
							break;
						case 'floating':
						default:
							this.$panel.addClass('mode-floating').appendTo('body');
							if (PME.settings.get('layerEditor')) {
								this.show();
							}
							break;
					}
					this.currentStyle = style;
					if (style !== previousStyle && typeof window.setAppContainer === 'function') {
						window.setAppContainer();
					}
					if (this.$panel.is(':visible')) {
						this.update();
					}
				}
			}
		},
		core: {
			init() {
				PicMixMakerExtension.settings.bindHotkeys();
				this.patchMakerUpdatePanel();
				this.patchContainEffectFilters();
				const refresh = () => window.maker.updatePanel();
				window.maker.canvas.on({
					'selection:created': refresh,
					'selection:updated': refresh,
					'selection:cleared': refresh
				});
				window.maker.updatePanel();
			},
			patchContainEffectFilters() {
				const originalContain = window.maker.containEffectFilters;
				window.maker.containEffectFilters = function(filter) {
					return originalContain(filter) || (filter && filter.isCmFilter);
				}
			},
			patchMakerUpdatePanel() {
				const originalUpdatePanel = window.maker.updatePanel;
				const extension = PicMixMakerExtension;
				window.maker.updatePanel = function() {
					originalUpdatePanel.apply(this, arguments);
					const activeObjects = window.maker.canvas.getActiveObjects();
					const { ui, features } = extension;
					const hasActiveObject = activeObjects.length > 0;
					const isAnyTextSelected = hasActiveObject && activeObjects.some(o => window.maker.isTextObject(o));
                    const isAnyITextSelected = hasActiveObject && activeObjects.some(o => window.maker.isITextObject && window.maker.isITextObject(o));

					ui.$outlinePanelButton.toggleClass('disabled', !hasActiveObject || isAnyTextSelected || isAnyITextSelected);
					ui.$blendPanelButton.add(ui.$skewerButton).add(ui.$alphaClipButton).add(ui.$imageMaskButton).toggleClass('disabled', !hasActiveObject || isAnyITextSelected);
					ui.$blurPanelButton.add(ui.$duotonePanelButton).add(ui.$rainbowPanelButton).add(ui.$imagePanelButton).add(ui.$clearFiltersButton).toggleClass('disabled', !hasActiveObject || isAnyITextSelected);
					ui.$imagePanel.toggleClass('disabled', !hasActiveObject || isAnyITextSelected);
					ui.$outlinePanel.toggleClass('disabled', !hasActiveObject || isAnyTextSelected || isAnyITextSelected);
					ui.$blendPanel.add(ui.$blurPanel).toggleClass('disabled', !hasActiveObject || isAnyITextSelected);
					ui.$duotonePanel.toggleClass('disabled', !hasActiveObject || isAnyITextSelected);
					ui.$rainbowPanel.toggleClass('disabled', !hasActiveObject || isAnyITextSelected);
					if (ui.$cmFiltersPanel) {
						ui.$cmFiltersPanel.find('li:not(#mk-cm-upload-button)').toggleClass('disabled', !hasActiveObject || isAnyITextSelected);
						$('#mk-cm-upload-button').toggle(!hasActiveObject || isAnyITextSelected);
					}
					if (hasActiveObject && !isAnyITextSelected) {
						const firstObject = activeObjects[0];
						features.outline.updatePanelState(firstObject);
						features.blendMode.updatePanelState(firstObject);
						features.skewer.updatePanelState();
						features.alphaClip.updatePanelState(firstObject);
						features.blur.updatePanelState(firstObject);
						features.imageSettings.updatePanelState(firstObject);
						features.duotone.updatePanelState(firstObject);
						features.rainbow.updatePanelState(firstObject);
						features.cmFilters.updatePanelState(firstObject);
						features.filterStrength.updatePanelState();
					} else {
                        features.outline.updatePanelState(null);
                        features.blur.updatePanelState(null);
                        features.imageSettings.updatePanelState(null);
                        features.duotone.updatePanelState(null);
                        features.rainbow.updatePanelState(null);
						if (features.cmFilters && features.cmFilters.updatePanelState) {
							features.cmFilters.updatePanelState(null);
						}
						features.filterStrength.updatePanelState();
					}
				};
			}
		}
	};
	const PicTweaxSeen = {
		key: 'pictweax_local_favorites',
		ids: new Set(),
		idFromSrc(src) {
			// pics look like /output/stamp/<size>/1/2/3/4/<id>_<code>.png
			const m = typeof src === 'string' && src.match(/\/output\/stamp\/[^?#]*?\/(\d+)_[a-z0-9]+\.(?:png|gif|jpe?g|webp)(?:[?#]|$)/i);
			return m ? m[1] : null;
		},
		async init() {
			try {
				const settings = await localforage.getItem('PicMixMakerExtension_Settings');
				if (settings && (settings.favorites === false || settings.favoritesMode === 'site')) return;
			} catch (e) {}
			await this.load();
			const st = document.createElement('style');
			st.textContent = `
.pfx-seen-wrap { position: relative !important; display: inline-block !important; line-height: 0 !important; }
.pfx-seen-star {
  position: absolute !important; top: 1px !important; left: 2px !important; z-index: 2 !important;
  color: var(--pfx-used, #FFD700) !important; font: 15px/1 sans-serif !important; text-shadow: 0 0 1px rgb(0 0 0 / 0.6), 0 0 3px color-mix(in srgb, var(--pfx-used, #FFD700) 80%, transparent), 0 0 6px color-mix(in srgb, var(--pfx-used, #FFD700) 45%, transparent) !important;
  pointer-events: none !important; margin: 0 !important; padding: 0 !important; background: none !important;
  transition: transform 0.15s !important;
}
.pfx-seen-wrap:hover > .pfx-seen-star { transform: rotate(-14deg) !important; }
html.pfx-still .pfx-seen-star { transition: none !important; transform: none !important; }`;
			document.head.appendChild(st);
			try {
				new BroadcastChannel('pictweax-local-favorites').onmessage = async () => {
					await this.load();
					this.refreshAll();
				};
			} catch (e) {}
			this.scan(document.body);
			new MutationObserver(muts => {
				for (const m of muts) {
					if (m.type === 'attributes') this.mark(m.target);
					else m.addedNodes.forEach(n => n.nodeType === 1 && this.scan(n));
				}
			}).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
		},
		async load() {
			try {
				this.ids = new Set(Object.keys((await localforage.getItem(this.key)) || {}));
			} catch (e) {
				this.ids = new Set();
			}
		},
		scan(root) {
			if (root.tagName === 'IMG') this.mark(root);
			if (root.querySelectorAll) root.querySelectorAll('img').forEach(img => this.mark(img));
		},
		refreshAll() {
			document.querySelectorAll('img').forEach(img => this.mark(img));
		},
		mark(img) {
			if (!img || img.tagName !== 'IMG') return;
			const id = this.idFromSrc(img.src || img.getAttribute('src') || img.currentSrc);
			const holder = img.parentElement;
			if (!holder) return;
			const existing = holder.querySelector(':scope > .pfx-seen-star');
			const want = !!id && this.ids.has(id);
			if (!want) {
				if (existing) existing.remove();
				return;
			}
			if (existing) return;
			let box = holder;
			if (!holder.classList.contains('pfx-seen-wrap') && !(holder.tagName === 'A' && holder.children.length === 1)) {
				box = document.createElement('span');
				img.parentNode.insertBefore(box, img);
				box.appendChild(img);
			}
			box.classList.add('pfx-seen-wrap');
			const star = document.createElement('span');
			star.className = 'pfx-seen-star';
			star.textContent = '\u2605';
			star.setAttribute('aria-hidden', 'true');
			box.appendChild(star);
		}
	};
	const PicTweaxFavPage = {
		init() {
			if (!/^\/stamp\/favorite/i.test(location.pathname)) return;
			const me = this, open = XMLHttpRequest.prototype.open, send = XMLHttpRequest.prototype.send;
			XMLHttpRequest.prototype.open = function(method, url) {
				this.__pfxUrl = String(url);
				return open.apply(this, arguments);
			};
			XMLHttpRequest.prototype.send = function(body) {
				const ids = me.ids(this.__pfxUrl, body);
				if (ids.length) this.addEventListener('load', () => {
					if (this.status >= 200 && this.status < 300 && me.fine(this.responseText)) me.drop(ids);
				});
				return send.apply(this, arguments);
			};
			if (typeof window.fetch === 'function') {
				const fetch = window.fetch;
				window.fetch = function(input, init) {
					const ids = me.ids(typeof input === 'string' ? input : input && input.url, init && init.body);
					const out = fetch.apply(this, arguments);
					if (ids.length) out.then(r => r.ok && r.clone().text().then(t => me.fine(t) && me.drop(ids))).catch(() => {});
					return out;
				};
			}
		},
		text(body) {
			if (!body) return '';
			if (typeof body === 'string') return body;
			if (body instanceof URLSearchParams) return body.toString();
			if (typeof FormData !== 'undefined' && body instanceof FormData) return Array.from(body.entries()).map(([k, v]) => k + '=' + (typeof v === 'string' ? v : '')).join('&');
			return '';
		},
		ids(url, body) {
			const all = (String(url || '') + ' ' + this.text(body)).replace(/\b(offset|page|limit|start|from|count|nb|p)=\d+/gi, '');
			if (!/fav/i.test(all)) return [];
			return Array.from(new Set(all.match(/\d{5,}/g) || [])).filter(id => document.querySelector('img.list-stamp-' + id));
		},
		fine(t) {
			try {
				const j = JSON.parse(t);
				return !(j && (j.success === false || j.error || j.status === 'error'));
			} catch (e) {
				return true;
			}
		},
		drop(ids) {
			ids.forEach(id => document.querySelectorAll('img.list-stamp-' + id).forEach(img => {
				let tile = img;
				while (tile.parentElement && tile.parentElement !== document.body && tile.parentElement.querySelectorAll('img[class*="list-stamp-"]').length === 1) tile = tile.parentElement;
				img.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }));
				img.dispatchEvent(new MouseEvent('mouseleave', { relatedTarget: document.body }));
				tile.remove();
			}));
		}
	};
	const PicTweaxBars = {
		rest: new WeakMap(),
		init() {
			document.addEventListener('scroll', (e) => {
				const el = e.target === document ? document.documentElement : e.target;
				if (!el || !el.classList) return;
				el.classList.add('pfx-scrolling');
				clearTimeout(this.rest.get(el));
				this.rest.set(el, setTimeout(() => el.classList.remove('pfx-scrolling'), 350));
			}, { capture: true, passive: true });
			document.addEventListener('mousemove', (e) => {
				const root = document.documentElement, near = root.scrollHeight > root.clientHeight && e.clientX >= root.clientWidth - 18;
				if (near !== root.classList.contains('pfx-bar-near')) root.classList.toggle('pfx-bar-near', near);
			}, { passive: true });
			document.addEventListener('mouseleave', () => document.documentElement.classList.remove('pfx-bar-near'));
		}
	};
	const PicTweaxFont = {
		use(on, remember) {
			document.documentElement.classList.toggle('pfx-dyslexia', !!on);
			if (on && !document.getElementById('pfx-comic-neue')) {
				['https://fonts.googleapis.com', 'https://fonts.gstatic.com'].forEach((href, i) => {
					const pre = document.createElement('link');
					pre.rel = 'preconnect';
					pre.href = href;
					if (i) pre.crossOrigin = '';
					document.head.appendChild(pre);
				});
				const link = document.createElement('link');
				link.id = 'pfx-comic-neue';
				link.rel = 'stylesheet';
				link.href = 'https://fonts.googleapis.com/css2?family=Comic+Neue:ital,wght@0,300;0,400;0,700;1,300;1,400;1,700&display=swap';
				document.head.appendChild(link);
			}
			if (remember) PFX_cookie('pfxDys', on ? 1 : 0);
		},
		still(on, remember) {
			document.documentElement.classList.toggle('pfx-still', !!on);
			if (remember) PFX_cookie('pfxStill', on ? 1 : 0);
		}
	};
	//    ---- dynamic global colors!  ----
	const PicTweaxSite = {
		profile: /^\/profile\//i.test(location.pathname) || /^(?!www\.)[^.]+\.picmix\.[a-z]+$/i.test(location.hostname),
		init() {
			const settings = PicMixMakerExtension.settings;
			const style = document.createElement('style');
			style.textContent = PicMixMakerExtension.ui.getCSS().split('\n').filter(l => /^html[.:]/.test(l)).join('\n');
			document.head.appendChild(style);
			if (/(?:^|; )pfxDys=1/.test(document.cookie)) PicTweaxFont.use(true);
			if (/(?:^|; )pfxStill=1/.test(document.cookie)) PicTweaxFont.still(true);
			// cookies before the cake
			const m = /(?:^|; )pfxTheme=([^;]*)/.exec(document.cookie);
			const [bg, ink, line, star] = m ? decodeURIComponent(m[1]).split(',') : [];
			settings.current = { ...settings.defaults, ...(bg ? { panelColor: bg, panelInk: ink || 'auto', panelLine: line || 'auto', starColor: star || 'auto' } : {}) };
			// the favorites star colour show forever
			const star0 = PicMixMakerExtension.features.theme.choice('starColor');
			if (star0 !== 'auto') document.documentElement.style.setProperty('--pfx-used', star0);
			this.start();
			this.stars();
			new MutationObserver(() => this.stars()).observe(document.body, { childList: true, subtree: true });
			localforage.getItem(settings.storageKey).then(saved => {
				if (!saved) return;
				const was = settings.get('panelColor') + settings.get('panelInk') + settings.get('panelLine') + settings.get('starColor');
				settings.current = { ...settings.defaults, ...saved };
				PicTweaxFont.use(!!saved.dyslexiaFont, true);
				PicTweaxFont.still(!!saved.stillMode, true);
				PicTweaxOldMaker.set(!!saved.oldMaker);
				const star1 = PicMixMakerExtension.features.theme.choice('starColor');
				if (star1 === 'auto') document.documentElement.style.removeProperty('--pfx-used');
				else document.documentElement.style.setProperty('--pfx-used', star1);
				if (settings.get('panelColor') + settings.get('panelInk') + settings.get('panelLine') + settings.get('starColor') !== was) this.start();
			}).catch(() => {});
		},
		start() {
			const theme = PicMixMakerExtension.features.theme, pick = theme.choice();
			this.own = pick === 'auto' ? null : theme.parse(pick).slice(0, 3);
			if (this.profile) return PicTweaxHeart.ready && PicTweaxHeart.apply();
			if (pick === 'auto' && !document.documentElement.classList.contains('pfx-site')) return;
			theme.site = true;
			theme.panelOrig = [255, 255, 255, 1];
			theme.mark(document.body, 'pfx-box');
			theme.apply();
		},
		stars() {
			document.querySelectorAll('.rate').forEach(el => {
				if (el.__pfxStars) return;
				const cs = getComputedStyle(el), url = (/url\(["']?(.*?)["']?\)/.exec(cs.backgroundImage) || [])[1];
				if (!url || !/star/i.test(url)) return;
				el.__pfxStars = true;
				const put = (kind) => {
					if (!kind) return;
					el.style.setProperty('--pfx-stars-img', `url("${url}")`);
					el.style.setProperty('--pfx-stars-size', cs.backgroundSize);
					el.style.setProperty('--pfx-stars-repeat', cs.backgroundRepeat);
					el.style.setProperty('--pfx-stars-pos', cs.backgroundPosition);
					el.dataset.pfxStars = kind;
				};
				if (!this.starKind) this.starKind = {};
				if (this.starKind[url] === undefined) {
					try {
						this.starKind[url] = localStorage.getItem('pfxStars ' + url) || undefined;
					} catch (err) {}
				}
				if (this.starKind[url] !== undefined) return put(this.starKind[url]);
				if (!this.starLook) this.starLook = {};
				if (!this.starLook[url]) this.starLook[url] = new Promise(done => {
					const img = new Image(), guess = () => done(/mask/i.test(url) ? 'holes' : null);
					img.crossOrigin = 'anonymous';
					img.onerror = guess;
					img.onload = () => {
						try {
							const w = img.naturalWidth, h = img.naturalHeight, c = document.createElement('canvas');
							c.width = w; c.height = h;
							const x = c.getContext('2d');
							x.drawImage(img, 0, 0);
							const corner = x.getImageData(0, 0, 1, 1).data[3], mid = x.getImageData(Math.floor(w > h * 3 ? w / 10 : w / 2), Math.floor(h / 2), 1, 1).data[3];
							done(corner > 200 && mid < 60 ? 'holes' : corner < 60 && mid > 200 ? 'solid' : null);
						} catch (err) {
							guess();
						}
					};
					img.src = url;
				}).then(kind => {
					this.starKind[url] = kind;
					try {
						if (kind) localStorage.setItem('pfxStars ' + url, kind);
					} catch (err) {}
					return kind;
				});
				this.starLook[url].then(put);
			});
		},
		chrome(c, ink) {
			const theme = PicMixMakerExtension.features.theme;
			if (!c) {
				theme.paintSite(false);
				return document.documentElement.classList.remove('pfx-ink');
			}
			theme.site = theme.profile = true;
			theme.panelOrig = [255, 255, 255, 1];
			const night = PicTweaxHeart.night;
			theme.apply({ bg: theme.hex(c), ink: ink ? theme.hex(ink) : night ? theme.choice('panelInk') : 'auto', line: night ? theme.choice('panelLine') : 'auto' });
		}
	};
	const PicTweaxHeart = {
		HEARTS: { 0x2764: [165, 18, 21], 0x1F9E1: [255, 166, 140], 0x1F49B: [245, 227, 122], 0x1F49A: [151, 253, 187], 0x1F499: [6, 28, 130], 0x1F49C: [104, 35, 180], 0x1F497: [225, 147, 176], 0x1F90E: [92, 65, 65], 0x1F5A4: [32, 32, 32] },
		current: null,
		init() {
			this.me = document.getElementById('pMe');
			if (!this.me && !PicTweaxSite.profile) return;
			this.ready = true;
			const style = document.createElement('style');
			style.textContent = '[data-pfx-hi~="b"]::before, [data-pfx-hi~="a"]::after { filter: var(--pfx-heart-icon) !important; }';
			document.head.appendChild(style);
			const later = this.later = () => {
				clearTimeout(this.timer);
				this.timer = setTimeout(() => this.apply(), 150);
			};
			this.apply();
			new MutationObserver(later).observe(document.body, { childList: true, subtree: true, characterData: true });
			if (this.me) new MutationObserver(later).observe(this.me, { subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
			document.addEventListener('input', e => e.target.tagName === 'TEXTAREA' && this.box() === e.target && later());
		},
		// live preview hearts
		box() {
			const ta = document.querySelector('#pMe textarea, #meTxt');
			return ta && ta.getClientRects().length ? ta : null;
		},
		text() {
			const grab = (n) => {
				if (n.nodeType === 3) return n.nodeValue;
				if (n.nodeType !== 1 || /^(TEXTAREA|SCRIPT|STYLE|FORM)$/.test(n.tagName)) return '';
				if (n.tagName === 'IMG') return n.alt || '';
				let out = '';
				n.childNodes.forEach(c => { out += grab(c); });
				return out;
			};
			const ta = this.box();
			if (ta) return ta.value;
			this.me = document.getElementById('pMe') || this.me;
			return this.me ? grab(this.me) : '';
		},
		hearts() {
			const out = [];
			for (const ch of this.text()) {
				const c = this.HEARTS[ch.codePointAt(0)];
				if (c && !out.includes(c)) out.push(c);
				if (out.length === 2) break;
			}
			return out;
		},
		lum: PFX_lum,
		apply() {
			let [c, ink] = this.hearts();
			const root = document.documentElement;
			this.night = !c && !!PicTweaxSite.own;
			if (this.night) c = PicTweaxSite.own;
			const key = c ? c.join() + (ink ? '/' + ink.join() : '') + (this.night ? '/own' : '') : null;
			const fresh = key !== this.current;
			if (fresh) {
				this.current = key;
				this.undo();
				if (!c) {
					PicTweaxSite.chrome(null);
					return root.style.removeProperty('background-color');
				}
				root.style.setProperty('background-color', `rgb(${c.join(', ')})`, 'important');
			}
			if (!c) return;
			this.fixPage(c, ink);
			if (fresh) PicTweaxSite.chrome(c, ink);
		},
		undo() {
			document.querySelectorAll('[data-pfx-heart]').forEach(el => {
				const was = this.was && this.was.get(el) || {};
				el.dataset.pfxHeart.split(' ').forEach(prop => was[prop] && was[prop][0] ? el.style.setProperty(prop, ...was[prop]) : el.style.removeProperty(prop));
				delete el.dataset.pfxHeart;
				delete el.dataset.pfxPill;
				delete el.dataset.pfxIcon;
				delete el.dataset.pfxHi;
			});
			document.querySelectorAll('svg.pfx-heart-svg').forEach(el => el.remove());
		},
		flat(t) {
			const id = 'pfx-heart-' + t.map(v => v.toString(16).padStart(2, '0')).join('');
			if (!document.getElementById(id)) {
				const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
				svg.setAttribute('class', 'pfx-heart-svg');
				svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
				svg.innerHTML = `<filter id="${id}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 ${t[0] / 255} 0 0 0 0 ${t[1] / 255} 0 0 0 0 ${t[2] / 255} 0 0 0 1 0"/></filter>`;
				document.body.appendChild(svg);
			}
			return `url(#${id})`;
		},
		tint(url, t) {
			if (!this.tints) this.tints = new Map();
			const key = url + '|' + t.join();
			if (!this.tints.has(key)) {
				this.tints.set(key, new Promise(res => {
					const im = new Image(), src = PFX_svgSized(url);
					im.crossOrigin = 'anonymous';
					im.onload = () => {
						try {
							const c = document.createElement('canvas'), [w, h] = PFX_imgSize(im, src);
							c.width = Math.round(w) || 16;
							c.height = Math.round(h) || 16;
							const x = c.getContext('2d');
							x.drawImage(im, 0, 0, c.width, c.height);
							const img = x.getImageData(0, 0, c.width, c.height), d = img.data;
							for (let i = 0; i < d.length; i += 4) [d[i], d[i + 1], d[i + 2]] = t;
							x.putImageData(img, 0, 0);
							res(c.toDataURL());
						} catch (e) {
							res(null);
						}
					};
					im.onerror = () => res(null);
					im.src = src;
				}));
			}
			return this.tints.get(key);
		},
		icon(el, cs) {
			const r = el.getBoundingClientRect();
			if (el.tagName === 'IMG' && !el.complete && !el.dataset.pfxWait) {
				el.dataset.pfxWait = '1';
				el.addEventListener('load', () => this.later && this.later(), { once: true });
			}
			if (!r.width || !r.height || r.width > 48 || r.height > 48 || el.textContent.trim()) return null;
			const tag = el.tagName.toUpperCase();
			if (tag === 'IMG') return 'img';
			if (tag === 'SVG') return 'svg';
			if (/url\(/.test(cs.backgroundImage + (cs.webkitMaskImage || cs.maskImage || ''))) return 'bg';
			return ['before', 'after'].some(w => this.shown(getComputedStyle(el, '::' + w))) ? 'glyph' : null;
		},
		shown(ps) {
			return !/^(none|normal)$/.test(ps.content) && (!/^(""|'')$/.test(ps.content) || /url\(/.test(ps.backgroundImage));
		},
		set(el, prop, value) {
			const had = el.dataset.pfxHeart ? el.dataset.pfxHeart.split(' ') : [];
			if (!had.includes(prop)) {
				if (!this.was) this.was = new WeakMap();
				const was = this.was.get(el) || {};
				was[prop] = [el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop)];
				this.was.set(el, was);
			}
			el.style.setProperty(prop, value, 'important');
			if (!had.includes(prop)) el.dataset.pfxHeart = had.concat(prop).join(' ');
		},
		parse(str) {
			const m = /rgba?\(([^)]+)\)/.exec(str || '');
			if (!m) return null;
			const a = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
			return [a[0], a[1], a[2], a.length > 3 ? a[3] : 1];
		},
		mix(a, b, t) {
			return [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t));
		},
		fixPage(c, ink) {
			const key = this.current;
			const cr = PFX_contrast;
			const away = b => { const L = this.lum(b); return cr(1, L) >= cr(0, L) ? [255, 255, 255] : [0, 0, 0]; };
			const towards = away(c), rgb = x => `rgb(${x.join(', ')})`;
			const theme = PicMixMakerExtension.features.theme;
			const line = rgb(this.mix(c, towards, 0.35)), pill = theme.parse(theme.tone(c, towards[0] ? 0.1 : -0.1)).slice(0, 3), card = this.mix(c, towards, 0.07);
			const memo = new Map();
			// color behind el or null
			const under = (el) => {
				const path = [];
				let res = c;
				for (let a = el; a && a !== document.documentElement; a = a.parentElement) {
					if (memo.has(a)) {
						res = memo.get(a);
						break;
					}
					path.push(a);
					if (a.dataset.pfxPill) {
						res = a.dataset.pfxPill === 'card' ? card : pill;
						break;
					}
					const cs = getComputedStyle(a), bg = this.parse(cs.backgroundColor);
					if ((bg && bg[3] > 0.5) || /gradient/.test(cs.backgroundImage)) {
						res = null;
						break;
					}
				}
				path.forEach(a => memo.set(a, res));
				return res;
			};
			const readable = (t, b) => {
				const L = this.lum(b), to = away(b);
				if (Math.max(t[0], t[1], t[2]) - Math.min(t[0], t[1], t[2]) <= 30) return this.mix(t, to, 0.92);
				for (let k = 1; k <= 10; k++) {
					const m = this.mix(t, to, k / 10);
					if (cr(this.lum(m), L) >= 4.5) return m;
				}
				return to;
			};
			const grey = x => !!x && x[3] > 0.3 && Math.max(x[0], x[1], x[2]) - Math.min(x[0], x[1], x[2]) <= 30;
			const edit = /edit|pencil|crayon|modif|stylo/i, flag = /flag|lang|countr|pays|drapeau/i, icons = [];
			const kept = new Set(), groups = new Map(), hue = x => x && Math.max(x[0], x[1], x[2]) - Math.min(x[0], x[1], x[2]) > 40;
			const own = a => {
				const m = a.getAttribute('data-pfx');
				if (m) a.removeAttribute('data-pfx');
				const col = getComputedStyle(a).color;
				if (m) a.setAttribute('data-pfx', m);
				return col;
			};
			document.querySelectorAll('a').forEach(a => {
				if ((a.dataset.pfxHeart || '').includes('color')) return;
				const col = own(a), t = this.parse(col);
				if (!hue(t)) return;
				a.__pfxOwn = col;
				if (/sex|gender|female|male|girl|boy|femme|homme/i.test(a.className + ' ' + (a.parentElement && a.parentElement.className))) kept.add(a);
				const home = a.parentElement && a.parentElement.querySelectorAll('a').length > 1 ? a.parentElement : a.parentElement && a.parentElement.parentElement;
				if (!home) return;
				if (!groups.has(home)) groups.set(home, []);
				groups.get(home).push([a, t.slice(0, 3).join()]);
			});
			groups.forEach(list => list.length >= 4 && new Set(list.map(x => x[1])).size >= 2 && list.forEach(x => kept.add(x[0])));
			kept.forEach(a => this.set(a, 'color', a.__pfxOwn));
			document.body.querySelectorAll('*').forEach(el => {
				if (el.closest('.pfx-heart-svg, .pfx-seen-star, [data-pfx~="pfx-box"], [data-pfx~="pfx-box-img"], [data-pfx~="pfx-search-pill"]') || (el.parentElement && el.parentElement.closest('svg'))) return;
				const kind = /^(IMG|svg|I)$/i.test(el.tagName) || !el.children.length ? this.icon(el, getComputedStyle(el)) : null;
				if (kind) return icons.push([el, kind]);
				if (/^(IMG|svg)$/i.test(el.tagName)) return;
				if (/^(SCRIPT|STYLE|TEXTAREA|INPUT|SELECT|CANVAS|VIDEO)$/i.test(el.tagName)) return;
				const cs = getComputedStyle(el), done = (el.dataset.pfxHeart || '').split(' ');
				const bg = this.parse(cs.backgroundColor), r = el.getBoundingClientRect();
				const words = [...el.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim());
				if (!done.includes('background-color') && bg && bg[3] > 0.1 && grey([bg[0], bg[1], bg[2], 1]) && !/^(absolute|fixed)$/.test(cs.position) && r.width > 3 && r.height > 3 && r.width <= 500 && r.height <= 80 && el.textContent.trim() && under(el.parentElement || el)) {
					this.set(el, 'background-color', rgb(pill));
					el.dataset.pfxPill = '1';
					memo.delete(el);
				} else if (this.night && !done.includes('background-color') && grey(bg) && bg[3] > 0.5 && this.lum(bg) > 0.6 && r.width > 3 && r.height > 3 && under(el.parentElement || el)) {
					this.set(el, 'background-color', rgb(card));
					el.dataset.pfxPill = 'card';
					memo.delete(el);
				}
				if (!done.includes('color') && words && !kept.has(el.closest('a'))) {
					const t = this.parse(cs.color), b = under(el);
					if (t && b && (ink || cr(this.lum(t), this.lum(b)) < 4.5)) this.set(el, 'color', rgb(ink || readable(t, b)));
				}
				const sides = ['Top', 'Right', 'Bottom', 'Left'].filter(k => parseFloat(cs['border' + k + 'Width']) > 0 && cs['border' + k + 'Style'] !== 'none');
				if (!done.includes('border-color') && sides.length && sides.every(k => grey(this.parse(cs['border' + k + 'Color']))) && under(el.parentElement || el)) this.set(el, 'border-color', line);
				if (!done.includes('background-color') && !el.dataset.pfxPill && grey(bg) && bg[3] > 0.5 && ((r.width > 0 && r.width <= 3) || (r.height > 0 && r.height <= 3)) && under(el.parentElement || el)) this.set(el, 'background-color', line);
			});
			const label = (pill) => {
				const w = document.createTreeWalker(pill, NodeFilter.SHOW_TEXT, { acceptNode: n => n.nodeValue.trim() ? 1 : 3 });
				const n = w.nextNode();
				return this.parse(getComputedStyle(n ? n.parentElement : pill).color);
			};
			icons.forEach(([el, kind]) => {
				const pillOf = el.closest('[data-pfx-pill="1"]'), b = under(el);
				if (!b || (el.dataset.pfxHeart || '').includes('filter') || (el.parentElement && el.parentElement.closest('[data-pfx-icon]'))) return;
				const host = el.parentElement || el;
				const names = [el.getAttribute('src'), el.id, el.className.baseVal ?? el.className, el.title, el.alt, getComputedStyle(el).backgroundImage, host.className, host.title, host.getAttribute('href')].join(' ');
				if (flag.test(names)) return;
				const named = edit.test(names);
				const glyph = kind === 'glyph' && ['before', 'after'].map(w => getComputedStyle(el, '::' + w)).find(ps => this.shown(ps));
				const own = glyph ? this.parse(glyph.color) : kind === 'svg' ? this.parse(getComputedStyle(el).color) : [17, 17, 17];
				const faint = !!own && cr(this.lum(own), this.lum(b)) < 4.5;
				let t = ink;
				if (!t && pillOf) t = label(pillOf);
				else if (!t && (named || kind === 'glyph' || kind === 'svg') && faint) t = readable(own, b);
				if (t && (pillOf || named || (ink && kind !== 'img') || (!ink && kind !== 'bg'))) {
					this.set(el, 'filter', this.flat(t.slice(0, 3)));
					el.dataset.pfxIcon = '1';
				}
			});
			document.querySelectorAll('[data-pfx-pill="1"]').forEach(el => {
				const done = el.dataset.pfxHeart || '', t = (ink || label(el)).slice(0, 3);
				['before', 'after'].forEach(w => {
					const ps = getComputedStyle(el, '::' + w);
					const hi = (el.dataset.pfxHi || '').split(' ').filter(Boolean);
					if (!this.shown(ps) || done.includes('--pfx-heart-icon') && hi.includes(w[0])) return;
					el.dataset.pfxHi = hi.concat(w[0]).join(' ');
					this.set(el, '--pfx-heart-icon', this.flat(t));
				});
				const bg = getComputedStyle(el).backgroundImage, m = /url\("?([^")]+)"?\)/.exec(bg || '');
				if (!m || done.includes('background-image')) return;
				this.tint(m[1], t).then(data => {
					if (data && el.dataset.pfxPill && this.current === key) this.set(el, 'background-image', bg.replace(m[0], `url("${data}")`));
				});
			});
		}
	};
	const PicTweaxOldMaker = {
		on: /(?:^|; )pfxOldMaker=1/.test(document.cookie),
		set(on) {
			this.on = !!on;
			PFX_cookie('pfxOldMaker', on ? 1 : 0);
		},
		target(el) {
			const hit = el && el.closest && el.closest('a[href], button, [role="button"]');
			if (!hit) return null;
			if (hit.matches('a[href]')) {
				if (hit.dataset.pfxOldMaker) return { hit, url: hit.href };
				let url;
				try {
					url = new URL(hit.getAttribute('href'), location.href);
				} catch (err) {
					return null;
				}
				if (/(^|\.)picmix\.[a-z]+$/i.test(url.hostname) && /^\/studio\/?$/i.test(url.pathname)) return { hit, url: new URL('/maker/app', url).href };
			}
			if (!/^\/studio/i.test(location.pathname) && hit.closest('header, nav, [id*="header"], [class*="header"]') && /^create a picmix$/i.test((hit.textContent || '').trim())) return { hit, url: location.origin.replace(/\/\/(?!www\.)[^.]+\.(picmix\.)/i, '//www.$1') + '/maker/app' };
			return null;
		},
		init() {
			const swap = (e) => {
				const t = this.on && this.target(e.target);
				if (!t || !t.hit.matches('a[href]')) return;
				t.hit.dataset.pfxOldMaker = '1';
				t.hit.href = t.url;
			};
			['pointerdown', 'mousedown', 'touchstart', 'focusin', 'contextmenu'].forEach(type => document.addEventListener(type, swap, true));
			const go = (e) => {
				const t = this.on && this.target(e.target);
				if (!t) return;
				const extra = e.type === 'auxclick' || e.ctrlKey || e.metaKey || e.shiftKey;
				if (extra && t.hit.matches('a[href]')) return;
				e.preventDefault();
				e.stopImmediatePropagation();
				if (extra) window.open(t.url, '_blank');
				else location.assign(t.url);
			};
			window.addEventListener('click', go, true);
			window.addEventListener('auxclick', (e) => {
				if (e.button === 1) go(e);
			}, true);
		}
	};
	PicTweaxOldMaker.init();
	PicTweaxBars.init();
	if (/^\/maker\/app/.test(location.pathname)) {
		PicMixMakerExtension.init();
	} else {
		console.log('pictweax ' + PFX_VERSION + ' is marking stickers already in local favorites');
		PicTweaxSeen.init();
		PicTweaxFavPage.init();
		PicTweaxSite.init();
		PicTweaxHeart.init();
	}
   })();