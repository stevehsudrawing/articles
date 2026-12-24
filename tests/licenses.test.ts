import { describe, expect, it } from "vitest";
import {
  LICENSES,
  type LicenseEntry,
  type LicenseId,
} from "../src/content.config";
import {
  defaultLocale,
  localeIdentities,
  type Locale,
} from "../src/i18n/locales";
import { messagesOf, t } from "../src/i18n/messages";
import { licenseMirrorUrl, licenseUrl, licenseValue } from "../src/licenses";

/**
 * Independent copies of every resolved license, including the exact wording,
 * punctuation, and deed URL for each locale.
 */
const EXPECTED: Record<LicenseId, Record<Locale, LicenseEntry>> = {
  "All-Rights-Reserved": {
    "zh-hans": {
      label: "保留所有权利",
      title: "作者保留所有权利。未经许可，不得重复使用。",
    },
    en: {
      label: "All rights reserved",
      title: "The author reserves all rights. No reuse without permission.",
    },
    "zh-hant": {
      label: "保留所有權利",
      title: "作者保留所有權利。未經許可，不得重複使用。",
    },
  },
  "CC0-1.0": {
    "zh-hans": {
      label: "CC0 1.0",
      title: "CC0 1.0 通用",
      url: "https://creativecommons.org/publicdomain/zero/1.0/deed.zh-hans",
    },
    en: {
      label: "CC0 1.0",
      title: "CC0 1.0 Universal",
      url: "https://creativecommons.org/publicdomain/zero/1.0/deed.en",
    },
    "zh-hant": {
      label: "CC0 1.0",
      title: "CC0 1.0 通用",
      url: "https://creativecommons.org/publicdomain/zero/1.0/deed.zh-hant",
    },
  },
  "CC-BY-4.0": {
    "zh-hans": {
      label: "CC BY 4.0",
      title: "署名 4.0 协议国际版",
      url: "https://creativecommons.org/licenses/by/4.0/deed.zh-hans",
    },
    en: {
      label: "CC BY 4.0",
      title: "Attribution 4.0 International",
      url: "https://creativecommons.org/licenses/by/4.0/deed.en",
    },
    "zh-hant": {
      label: "CC BY 4.0",
      title: "姓名標示 4.0 國際",
      url: "https://creativecommons.org/licenses/by/4.0/deed.zh-hant",
    },
  },
  "CC-BY-SA-4.0": {
    "zh-hans": {
      label: "CC BY-SA 4.0",
      title: "署名—相同方式共享 4.0 协议国际版",
      url: "https://creativecommons.org/licenses/by-sa/4.0/deed.zh-hans",
    },
    en: {
      label: "CC BY-SA 4.0",
      title: "Attribution-ShareAlike 4.0 International",
      url: "https://creativecommons.org/licenses/by-sa/4.0/deed.en",
    },
    "zh-hant": {
      label: "CC BY-SA 4.0",
      title: "姓名標示─相同方式分享 4.0 國際",
      url: "https://creativecommons.org/licenses/by-sa/4.0/deed.zh-hant",
    },
  },
  "CC-BY-ND-4.0": {
    "zh-hans": {
      label: "CC BY-ND 4.0",
      title: "署名—禁止演绎 4.0 协议国际版",
      url: "https://creativecommons.org/licenses/by-nd/4.0/deed.zh-hans",
    },
    en: {
      label: "CC BY-ND 4.0",
      title: "Attribution-NoDerivatives 4.0 International",
      url: "https://creativecommons.org/licenses/by-nd/4.0/deed.en",
    },
    "zh-hant": {
      label: "CC BY-ND 4.0",
      title: "姓名標示─禁止改作 4.0 國際",
      url: "https://creativecommons.org/licenses/by-nd/4.0/deed.zh-hant",
    },
  },
  "CC-BY-NC-4.0": {
    "zh-hans": {
      label: "CC BY-NC 4.0",
      title: "署名—非商业性使用 4.0 协议国际版",
      url: "https://creativecommons.org/licenses/by-nc/4.0/deed.zh-hans",
    },
    en: {
      label: "CC BY-NC 4.0",
      title: "Attribution-NonCommercial 4.0 International",
      url: "https://creativecommons.org/licenses/by-nc/4.0/deed.en",
    },
    "zh-hant": {
      label: "CC BY-NC 4.0",
      title: "姓名標示─非商業性 4.0 國際",
      url: "https://creativecommons.org/licenses/by-nc/4.0/deed.zh-hant",
    },
  },
  "CC-BY-NC-SA-4.0": {
    "zh-hans": {
      label: "CC BY-NC-SA 4.0",
      title: "署名—非商业性使用—相同方式共享 4.0 协议国际版",
      url: "https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans",
    },
    en: {
      label: "CC BY-NC-SA 4.0",
      title: "Attribution-NonCommercial-ShareAlike 4.0 International",
      url: "https://creativecommons.org/licenses/by-nc-sa/4.0/deed.en",
    },
    "zh-hant": {
      label: "CC BY-NC-SA 4.0",
      title: "姓名標示─非商業性─相同方式分享 4.0 國際",
      url: "https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hant",
    },
  },
  "CC-BY-NC-ND-4.0": {
    "zh-hans": {
      label: "CC BY-NC-ND 4.0",
      title: "署名—非商业性使用—禁止演绎 4.0 协议国际版",
      url: "https://creativecommons.org/licenses/by-nc-nd/4.0/deed.zh-hans",
    },
    en: {
      label: "CC BY-NC-ND 4.0",
      title: "Attribution-NonCommercial-NoDerivatives 4.0 International",
      url: "https://creativecommons.org/licenses/by-nc-nd/4.0/deed.en",
    },
    "zh-hant": {
      label: "CC BY-NC-ND 4.0",
      title: "姓名標示─非商業性─禁止改作 4.0 國際",
      url: "https://creativecommons.org/licenses/by-nc-nd/4.0/deed.zh-hant",
    },
  },
};

describe("licenseValue", () => {
  for (const id of Object.keys(LICENSES) as LicenseId[]) {
    for (const locale of localeIdentities) {
      it(`resolves ${id} in ${locale}`, () => {
        expect(licenseValue(locale, id)).toEqual(EXPECTED[id][locale]);
      });
    }
  }

  it("defines the seven CC labels only in the base locale and falls back to them", () => {
    const base = messagesOf(defaultLocale);
    const translations = localeIdentities.filter(
      (locale) => locale !== defaultLocale,
    );

    for (const id of Object.keys(LICENSES) as LicenseId[]) {
      if (id === "All-Rights-Reserved") continue;
      const { labelKey } = LICENSES[id];
      expect(base[labelKey], labelKey).toBe(EXPECTED[id][defaultLocale].label);
      for (const locale of translations) {
        expect(messagesOf(locale)[labelKey], `${locale} ${labelKey}`).toBe(
          undefined,
        );
        expect(t(locale, labelKey), `${locale} ${labelKey}`).toBe(
          EXPECTED[id][locale].label,
        );
      }
    }
  });

  it("gives the reserved-rights license no URL key or URL message", () => {
    expect(LICENSES["All-Rights-Reserved"]).not.toHaveProperty("urlKey");
    for (const locale of localeIdentities) {
      const urlKeys = Object.keys(messagesOf(locale)).filter((key) =>
        key.startsWith("url-license-all-rights"),
      );
      expect(urlKeys, locale).toEqual([]);
    }
  });
});

describe("licenseUrl", () => {
  it("prefixes the default locale and keeps the trailing slash", () => {
    expect(licenseUrl("zh-hans", "restricted-artworks")).toBe(
      "/zh-hans/licenses/restricted-artworks/",
    );
  });

  it("keeps a non-default locale's prefix", () => {
    expect(licenseUrl("en", "restricted-artworks")).toBe(
      "/en/licenses/restricted-artworks/",
    );
  });
});

describe("licenseMirrorUrl", () => {
  it("names the markdown copy beside the page", () => {
    expect(licenseMirrorUrl("zh-hans", "restricted-artworks")).toBe(
      "/zh-hans/licenses/restricted-artworks/index.md",
    );
  });
});
