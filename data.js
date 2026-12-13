/* =====================================================
   Passiv Blind 施工店マップ — データ読み込み
   -----------------------------------------------------
   データの置き場所は CONFIG で切り替えます。
   - SHEET_CSV_URL にGoogleスプレッドシートのアドレスを入れると、そのシートを読みます。
     ふつうの共有リンク（…/edit#gid=0）でも、「ウェブに公開」のCSVのアドレスでも動きます。
     シートは「リンクを知っている全員が閲覧可」か「ウェブに公開」にしておく必要があります。
   - 空のままなら、このフォルダの contractors.json を読みます。
   パスワードなどの秘密はこのファイルに書かないでください（公開リポジトリです）。
===================================================== */
const PB_CONFIG = {
  SHEET_CSV_URL: "",
  JSON_URL: "contractors.json",
  CONTACT_EMAIL: "air-labo@ok-depot.jp",
};

/* 都道府県（地方ごと）と県庁所在地のおおよその位置（近い順の並べ替えに使う） */
const PB_REGIONS = [
  ["北海道・東北", ["北海道","青森県","岩手県","宮城県","秋田県","山形県","福島県"]],
  ["関東", ["茨城県","栃木県","群馬県","埼玉県","千葉県","東京都","神奈川県"]],
  ["中部", ["新潟県","富山県","石川県","福井県","山梨県","長野県","岐阜県","静岡県","愛知県"]],
  ["近畿", ["三重県","滋賀県","京都府","大阪府","兵庫県","奈良県","和歌山県"]],
  ["中国", ["鳥取県","島根県","岡山県","広島県","山口県"]],
  ["四国", ["徳島県","香川県","愛媛県","高知県"]],
  ["九州・沖縄", ["福岡県","佐賀県","長崎県","熊本県","大分県","宮崎県","鹿児島県","沖縄県"]],
];
const PB_PREF_CENTER = {
  "北海道":[43.064,141.347],"青森県":[40.824,140.740],"岩手県":[39.704,141.153],"宮城県":[38.269,140.872],
  "秋田県":[39.719,140.102],"山形県":[38.240,140.364],"福島県":[37.750,140.468],"茨城県":[36.342,140.447],
  "栃木県":[36.566,139.884],"群馬県":[36.391,139.061],"埼玉県":[35.857,139.649],"千葉県":[35.605,140.123],
  "東京都":[35.690,139.692],"神奈川県":[35.448,139.643],"新潟県":[37.902,139.023],"富山県":[36.695,137.211],
  "石川県":[36.594,136.626],"福井県":[36.065,136.222],"山梨県":[35.664,138.568],"長野県":[36.651,138.181],
  "岐阜県":[35.391,136.722],"静岡県":[34.977,138.383],"愛知県":[35.180,136.907],"三重県":[34.730,136.509],
  "滋賀県":[35.004,135.869],"京都府":[35.021,135.756],"大阪府":[34.686,135.520],"兵庫県":[34.691,135.183],
  "奈良県":[34.685,135.833],"和歌山県":[34.226,135.168],"鳥取県":[35.504,134.238],"島根県":[35.472,133.051],
  "岡山県":[34.662,133.935],"広島県":[34.397,132.460],"山口県":[34.186,131.471],"徳島県":[34.066,134.559],
  "香川県":[34.340,134.043],"愛媛県":[33.842,132.766],"高知県":[33.560,133.531],"福岡県":[33.607,130.418],
  "佐賀県":[33.249,130.299],"長崎県":[32.745,129.874],"熊本県":[32.790,130.742],"大分県":[33.238,131.613],
  "宮崎県":[31.911,131.424],"鹿児島県":[31.560,130.558],"沖縄県":[26.212,127.681],
};
const PB_PREFS = PB_REGIONS.flatMap(r => r[1]);
const PB_TYPES = ["新築","リフォーム","法人","個人"];

/* スプレッドシートの見出し → データの項目 */
const PB_COLUMNS = {
  "会社名":"name","都道府県":"pref","住所":"address","緯度":"lat","経度":"lng",
  "対応エリア":"areas","対応内容":"types","電話":"phone","電話番号":"phone","メール":"email",
  "メールアドレス":"email","Webサイト":"website","ウェブサイト":"website","HP":"website",
  "写真URL":"imageUrl","施工実績件数":"cases","施工実績":"cases","コメント":"comment","掲載":"publish",
};

function pbExtractPref(addr){
  const s = String(addr||"");
  return PB_PREFS.find(p => s.startsWith(p)) || PB_PREFS.find(p => s.includes(p)) || "";
}
function pbSplitList(v){
  if (Array.isArray(v)) return v.map(s => String(s).trim()).filter(Boolean);
  return String(v||"").split(/[,、，\/／・\s]+/).map(s => s.trim()).filter(Boolean);
}
function pbNum(v){ const n = parseFloat(String(v ?? "").replace(/[^\d.\-]/g,"")); return isFinite(n) ? n : null; }

/* 1件分のデータを整える（どの形で入ってきても同じ形にする） */
function pbNormalize(raw, i){
  const c = {
    id: String(raw.id || "r" + (i+1)),
    name: String(raw.name||"").trim(),
    address: String(raw.address||"").trim(),
    phone: String(raw.phone||"").trim(),
    email: String(raw.email||"").trim(),
    website: String(raw.website||"").trim(),
    imageUrl: String(raw.imageUrl||"").trim(),
    comment: String(raw.comment||"").trim(),
  };
  c.pref = String(raw.pref||"").trim() || pbExtractPref(c.address);
  c.lat = pbNum(raw.lat); c.lng = pbNum(raw.lng);
  if (c.lat === 0 && c.lng === 0) { c.lat = null; c.lng = null; }
  c.areas = pbSplitList(raw.areas);
  if (c.pref && !c.areas.includes(c.pref)) c.areas.unshift(c.pref);
  c.types = pbSplitList(raw.types).filter(t => PB_TYPES.includes(t));
  c.cases = Math.max(0, Math.round(pbNum(raw.cases) || 0));
  const pub = String(raw.publish ?? "").trim();
  c.hidden = /^(×|✕|x|X|非掲載|非公開|no|false|0)$/.test(pub);
  return c;
}

/* CSV（ダブルクォート・改行入りのセルにも対応） */
function pbParseCSV(text){
  const rows = []; let row = [], cell = "", q = false;
  text = String(text).replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++){
    const ch = text[i];
    if (q){
      if (ch === '"'){ if (text[i+1] === '"'){ cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ","){ row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r"){
      if (ch === "\r" && text[i+1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(v => String(v).trim() !== ""));
}
function pbRowsToObjects(rows){
  if (!rows.length) return [];
  const keys = rows[0].map(h => PB_COLUMNS[String(h).trim()] || null);
  return rows.slice(1).map(r => {
    const o = {};
    keys.forEach((k, i) => { if (k) o[k] = r[i] ?? ""; });
    return o;
  });
}

/* スプレッドシートのアドレス → CSVで読めるアドレス */
function pbSheetCsvUrl(url){
  url = String(url || "").trim();
  if (!url) return "";
  if (/[?&]output=csv|tqx=out:csv/.test(url)) return url;          // すでにCSVのアドレス
  if (/\/spreadsheets\/d\/e\//.test(url)){                          // 「ウェブに公開」のアドレス
    const base = url.split(/[?#]/)[0].replace(/\/pub(html)?$/, "/pub");
    const gid = (url.match(/[#?&]gid=(\d+)/) || [])[1];
    return base + "?output=csv" + (gid ? "&gid=" + gid : "");
  }
  const id = (url.match(/\/spreadsheets\/d\/([\w-]+)/) || [])[1];   // ふつうの共有リンク
  if (!id) return url;
  const gid = (url.match(/[#?&]gid=(\d+)/) || [])[1] || "0";
  return "https://docs.google.com/spreadsheets/d/" + id + "/gviz/tq?tqx=out:csv&headers=1&gid=" + gid;
}

/* データを読む → { contractors, sample, updated, source } */
async function pbLoadData(){
  if (PB_CONFIG.SHEET_CSV_URL){
    const res = await fetch(pbSheetCsvUrl(PB_CONFIG.SHEET_CSV_URL), { cache: "no-store" });
    if (!res.ok) throw new Error("スプレッドシートを読めませんでした（" + res.status + "）");
    const text = await res.text();
    if (/^\s*</.test(text)) throw new Error("スプレッドシートが公開されていないため読めませんでした");
    const list = pbRowsToObjects(pbParseCSV(text)).map(pbNormalize).filter(c => c.name);
    return { contractors: list, sample: false, updated: "", source: "sheet" };
  }
  const res = await fetch(PB_CONFIG.JSON_URL, { cache: "no-cache" });
  if (!res.ok) throw new Error("データファイルを読めませんでした（" + res.status + "）");
  const json = await res.json();
  const arr = Array.isArray(json) ? json : (json.contractors || []);
  return {
    contractors: arr.map(pbNormalize).filter(c => c.name),
    sample: !!json.sample,
    updated: json.updated || "",
    source: "json",
  };
}

/* 住所 → 緯度経度（国土地理院の住所検索。結果は端末に覚えておく） */
const PB_GEO_KEY = "pbmap_geocache_v1";
function pbGeoCache(){ try { return JSON.parse(localStorage.getItem(PB_GEO_KEY) || "{}"); } catch(e){ return {}; } }
function pbNormalizeAddress(s){
  s = String(s).replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[－ー―‐]/g, "-");
  const kd = {"〇":0,"一":1,"二":2,"三":3,"四":4,"五":5,"六":6,"七":7,"八":8,"九":9};
  s = s.replace(/([一二三四五六七八九十]+)丁目/g, (m, k) => {
    let n = 0;
    if (k === "十") n = 10;
    else if (k.startsWith("十")) n = 10 + kd[k[1]];
    else if (k.endsWith("十")) n = kd[k[0]] * 10;
    else if (k.length === 3 && k[1] === "十") n = kd[k[0]] * 10 + kd[k[2]];
    else if (k.length === 1) n = kd[k];
    else return m;
    return n + "丁目";
  });
  return s;
}
async function pbGeocode(address){
  if (!address) return null;
  const cache = pbGeoCache();
  if (cache[address]) return cache[address];
  const n = pbNormalizeAddress(address);
  const tries = [address, n, n.replace(/丁目/g,"-").replace(/番地?/g,"-").replace(/号.*$/,"").replace(/-+$/,"")];
  const broad = n.match(/^(.+?[都道府県].+?[市区町村])/);
  if (broad) tries.push(broad[1]);
  for (const q of [...new Set(tries)]){
    try {
      const r = await fetch("https://msearch.gsi.go.jp/address-search/AddressSearch?q=" + encodeURIComponent(q));
      if (!r.ok) continue;
      const d = await r.json();
      if (Array.isArray(d) && d[0] && d[0].geometry && d[0].geometry.coordinates){
        const [lng, lat] = d[0].geometry.coordinates;
        const hit = { lat: +lat, lng: +lng, rough: q === (broad && broad[1]) };
        cache[address] = hit;
        try { localStorage.setItem(PB_GEO_KEY, JSON.stringify(cache)); } catch(e){}
        return hit;
      }
    } catch(e){}
  }
  return null;
}
/* 位置がない業者に位置をつける（見つからなければ県庁所在地あたり） */
async function pbFillLocations(list){
  for (const c of list){
    if (c.lat != null && c.lng != null) continue;
    const g = await pbGeocode(c.address);
    if (g){ c.lat = g.lat; c.lng = g.lng; c.rough = !!g.rough; }
    else if (PB_PREF_CENTER[c.pref]){ [c.lat, c.lng] = PB_PREF_CENTER[c.pref]; c.rough = true; }
  }
  return list;
}

function pbDistanceKm(a, b){
  if (!a || !b || a[0] == null || b[0] == null) return null;
  const R = 6371, t = Math.PI / 180;
  const dLat = (b[0]-a[0]) * t, dLng = (b[1]-a[1]) * t;
  const x = Math.sin(dLat/2)**2 + Math.cos(a[0]*t) * Math.cos(b[0]*t) * Math.sin(dLng/2)**2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
function pbEsc(s){
  return String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;");
}
function pbSafeUrl(u){
  u = String(u||"").trim();
  return /^https?:\/\//i.test(u) ? u : "";
}
