// Contact form: the fields, the CTA pre-fill and validation, used by the form (js/sections/contact).
// Error wording: Figma's Contact Us validation state for the email, country and "achieve" messages; the others
// follow the same pattern (PROPOSED).
(() => {
  "use strict";

  const AREAS = [
    "MidaOne",
    "Voice by Mida",
    "Collections",
    "Recovery",
    "Tyche",
    "Developer/API",
    "Partnerships",
    "Other",
  ];

  // "How did you hear about us?" (optional; the old site's list, adapted; PROPOSED). Owner, 30 Nov 2026.
  const SOURCES = [
    "LinkedIn",
    "Instagram",
    "Facebook",
    "X",
    "Google",
    "Blog",
    "Email",
    "Mida sales team",
    "Other",
  ];

  // ?interest=… values used by the site's CTAs (links in js/site.js), plus a few obvious aliases. The CTAs only
  // pre-tick an area (owner, 30 Nov 2026: no enquiry type any more; an old &type=demo is ignored).
  const INTEREST_PARAM = {
    midaone: "MidaOne",
    "voice-by-mida": "Voice by Mida",
    "mida-ai": "Voice by Mida",
    midacollect: "Collections",
    collections: "Collections",
    midarecovery: "Recovery",
    recovery: "Recovery",
    tyche: "Tyche",
    developer: "Developer/API",
    developers: "Developer/API",
    api: "Developer/API",
    partnerships: "Partnerships",
    other: "Other",
  };

  /** The area an ?interest=… value stands for, or "". */
  function areaFromParam(v) {
    return (v && INTEREST_PARAM[v.toLowerCase()]) || "";
  }

  // The form's values (see the form's script for where each comes from):
  //   name, email, company, jobTitle, message, phone: text
  //   countryCode: ISO 3166-1 alpha-2, from the country list;  country: its English name, as shown
  //   interests: the ticked areas, at least one (owner, 30 Nov 2026)
  //   source: How did you hear about us? (optional)
  //   phoneCode: ISO code of the dialling-code choice (the +1 countries share a code)
  //
  // A field's error is { summary, inline }: the summary line (a link to the field) and the message under the field.
  // The fields that can have one: name, email, company, country, interest, message, phone.

  const same = (m) => ({ summary: m, inline: m });
  const MESSAGES = {
    name: same("Enter your full name"),
    emailEmpty: same("Enter your work email"),
    emailFormat: {
      summary: "Enter a work email in the right format",
      inline: "Enter a work email in the right format, like name@company.com",
    },
    company: same("Enter your company or organisation"),
    country: same("Choose your country or market"),
    interest: same("Choose at least one area"),
    message: same("Tell us what you’d like to achieve"),
    phone: same("Enter a phone number using digits only"),
  };

  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const PHONE = /^[\d\s()\-.]{5,20}$/;

  /** One field's error, or null. `knownCountry` says whether countryCode is in the country list. */
  function validateField(field, v, knownCountry) {
    switch (field) {
      case "name":
        return v.name.trim() ? null : MESSAGES.name;
      case "email":
        if (!v.email.trim()) return MESSAGES.emailEmpty;
        return EMAIL.test(v.email.trim()) ? null : MESSAGES.emailFormat;
      case "company":
        return v.company.trim() ? null : MESSAGES.company;
      case "country":
        return v.countryCode && knownCountry(v.countryCode) ? null : MESSAGES.country;
      case "interest":
        return v.interests.length && v.interests.every((a) => AREAS.includes(a)) ? null : MESSAGES.interest;
      case "message":
        return v.message.trim() ? null : MESSAGES.message;
      case "phone":
        return !v.phone.trim() || PHONE.test(v.phone.trim()) ? null : MESSAGES.phone;
    }
  }

  // The form's order (v2: the phone sits next to the country), so the error summary lists fields as they appear.
  const FIELD_ORDER = ["name", "email", "company", "country", "phone", "interest", "message"];

  /** Every field's error, by field; an empty object when the values can be sent. */
  function validateAll(v, knownCountry) {
    const errors = {};
    for (const f of FIELD_ORDER) {
      const e = validateField(f, v, knownCountry);
      if (e) errors[f] = e;
    }
    return errors;
  }

  // ISO 3166-1 alpha-2 codes; names come from Intl.DisplayNames in the browser.
  const COUNTRY_CODES = (
    "AF AX AL DZ AS AD AO AI AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BA BW BR IO VG BN BG BF BI KH CM CA " +
    "CV BQ KY CF TD CL CN CX CC CO KM CG CD CK CR CI HR CU CW CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FK FO FJ FI FR GF " +
    "PF GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KZ KE KI XK KW " +
    "KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI " +
    "NE NG NU NF KP MK MP NO OM PK PW PS PA PG PY PE PH PN PL PT PR QA RE RO RU RW WS SM ST SA SN RS SC SL SG SX SK SI SB " +
    "SO ZA KR SS ES LK BL SH KN LC MF PM VC SD SR SJ SE CH SY TW TJ TZ TH TL TG TK TO TT TN TR TM TC TV UG UA AE GB US UY " +
    "UZ VU VA VE VN WF EH YE ZM ZW"
  ).split(" ");
  const COUNTRY_SET = new Set(COUNTRY_CODES);
  const isCountryCode = (code) => COUNTRY_SET.has(code);

  // Dialling codes for the phone field: Mida's markets first, then common ones (international format support).
  // The same list, in the same order, is the Country code menu in contact.html.
  const DIAL_CODES = [
    { code: "NG", name: "Nigeria", dial: "+234" },
    { code: "GH", name: "Ghana", dial: "+233" },
    { code: "KE", name: "Kenya", dial: "+254" },
    { code: "ZA", name: "South Africa", dial: "+27" },
    { code: "EG", name: "Egypt", dial: "+20" },
    { code: "CI", name: "Côte d’Ivoire", dial: "+225" },
    { code: "SN", name: "Senegal", dial: "+221" },
    { code: "CM", name: "Cameroon", dial: "+237" },
    { code: "UG", name: "Uganda", dial: "+256" },
    { code: "TZ", name: "Tanzania", dial: "+255" },
    { code: "RW", name: "Rwanda", dial: "+250" },
    { code: "ET", name: "Ethiopia", dial: "+251" },
    { code: "ZM", name: "Zambia", dial: "+260" },
    { code: "ZW", name: "Zimbabwe", dial: "+263" },
    { code: "MA", name: "Morocco", dial: "+212" },
    { code: "TN", name: "Tunisia", dial: "+216" },
    { code: "BJ", name: "Benin", dial: "+229" },
    { code: "TG", name: "Togo", dial: "+228" },
    { code: "SL", name: "Sierra Leone", dial: "+232" },
    { code: "LR", name: "Liberia", dial: "+231" },
    { code: "GM", name: "Gambia", dial: "+220" },
    { code: "MW", name: "Malawi", dial: "+265" },
    { code: "MZ", name: "Mozambique", dial: "+258" },
    { code: "BW", name: "Botswana", dial: "+267" },
    { code: "NA", name: "Namibia", dial: "+264" },
    { code: "AO", name: "Angola", dial: "+244" },
    { code: "CD", name: "DR Congo", dial: "+243" },
    { code: "GB", name: "United Kingdom", dial: "+44" },
    { code: "IE", name: "Ireland", dial: "+353" },
    { code: "US", name: "United States", dial: "+1" },
    { code: "CA", name: "Canada", dial: "+1" },
    { code: "AE", name: "United Arab Emirates", dial: "+971" },
    { code: "SA", name: "Saudi Arabia", dial: "+966" },
    { code: "IN", name: "India", dial: "+91" },
    { code: "PK", name: "Pakistan", dial: "+92" },
    { code: "FR", name: "France", dial: "+33" },
    { code: "DE", name: "Germany", dial: "+49" },
    { code: "NL", name: "Netherlands", dial: "+31" },
    { code: "ES", name: "Spain", dial: "+34" },
    { code: "PT", name: "Portugal", dial: "+351" },
    { code: "BR", name: "Brazil", dial: "+55" },
    { code: "SG", name: "Singapore", dial: "+65" },
  ];
  const dialOf = (code) => DIAL_CODES.find((d) => d.code === code)?.dial ?? "";

  Mida.contact = {
    AREAS,
    SOURCES,
    areaFromParam,
    MESSAGES,
    validateField,
    FIELD_ORDER,
    validateAll,
    COUNTRY_CODES,
    isCountryCode,
    DIAL_CODES,
    dialOf,
  };
})();
