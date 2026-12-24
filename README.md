# UsageTap Pricing Review

A local Chrome extension for recording a pricing-analysis video while reviewing company websites. No server, account, API key, store submission, or installation toolchain is required.

## Install locally

1. Keep this extension folder in a stable location. If you downloaded the ZIP, extract it first.
2. In Chrome, open `chrome://extensions`.
3. Turn on **Developer mode** in the upper right.
4. Click **Load unpacked** and select the folder containing `manifest.json`.
5. Pin **UsageTap Pricing Review** using Chrome’s Extensions menu, then click its icon.

The reviewer opens in Chrome’s side panel alongside the website. If needed, drag the panel divider to give the questions more space. Chrome 116 or newer is required.

## Review workflow

1. Click **Website queue** and paste URLs, `Company | URL | pricing URL`, or import a CSV. You can also click **Add project’s YC cohort**, which imports the website/reference URLs from your project’s existing cohort list. Florin has no website URL in that list, so its YC profile is used as the starting page. Those URLs are provided as references; company membership, pricing, and page freshness are not reverified by the extension.
2. Select a company to open its website. The extension reuses one browsing tab per window. **Pricing / reference** opens the optional reference URL in that same tab. Previous/next and the queue selector also navigate.
3. Use **On-camera** for a six-prompt first impression, **Quick pricing** for the original 18-question review of published pricing and docs, and **Deep economics** for the original 24-question cost, value, and risk review. All three keep independent answers; the original questionnaires and their saved results are preserved.
4. Record the target buyer and light/typical/heavy usage scenarios. Answer questions by dimension. Expand **Scoring anchors & evidence** to see 1/3/5 anchors and record page links or caveats. Click an already-selected answer to clear it. Unknown and N/A are available, and N/A should have a reason.
5. **Recording view** reduces explanatory clutter and enlarges scoring controls. It does not stop saving. Add the episode finding and first recommendation, then mark the scorecard reviewed. A completeness warning remains visible if questions or evidence are missing.
6. Click **Report & export** for comparison tables, pricing-strategy labels, and all answers. Choose a single depth or **All three scorecards**. Save a standalone **HTML report**, print/save a **PDF** through Chrome, export an **answers CSV**, or export a complete **JSON backup** for later restoration or report creation in another tool.

## Screen the queue before recording

Click **Website queue → Load researched recording briefs**. The bundled October 13, 2026 pass reviews public pages for Async, Dock, OpenTag, and Conifer. It keeps the other 26 cohort entries as **Not refreshed**; it does not claim to have rechecked all 30 companies. The original cohort is a reconstructed September 9 snapshot, not a verified census.

Use **Recording queue** to select **Pricing episodes**, **Strategy clips**, **Needs verification**, or the full list. Filtering changes the visible recording order, not the saved companies or answers. The prepared pricing shortlist is OpenTag, Dock, Conifer; Async is a strategy clip. These are editorial routes, not company maturity or quality scores.

**Episode brief** contains the hook, observed facts, source pages, unresolved question, caveats, and a researched script draft. Click a source to open it beside the panel. **Show researched script draft** opens an editable preview; you choose whether to use it as your finding. **Apply blank strategy labels** fills only empty labels, with source provenance; it never applies grades or overwrites existing labels.

Async supports a free-audit-to-implementation story but does not disclose the paid unit or amount on the reviewed pricing page. Dock supports an advertised-pricing episode, with a clear warning that its waitlist, signup, and trial claims conflict. OpenTag offers a shared-work-credit comparison. Conifer illustrates why a prepaid balance and a spending ceiling are different when automatic recharge is enabled.

The same briefs can be imported as an `usagetap-episode-prep` JSON file. They merge by normalized website URL. JSON backups now retain episode preparation along with the original answers. No scores are prefilled from missing public information, and no new web scraping runs inside the extension.

## Faster recording flow

**On-camera** has one 1–5 rating and one pass/fail check per dimension:

| Dimension | Rating | Binary check |
| --- | --- | --- |
| Acquire | How clear is the starting offer? | Is there an obvious next step to try or buy? |
| Monetize | How easily can I work out what I’ll pay? | Are the billing unit and allowance spelled out? |
| Protect | How clear is what happens when I hit a limit? | Is the allowance or spending-boundary behavior stated? |

Use **Next: Monetize / Protect** to move between rounds. On-camera displays direct 1–5 grades rather than 0–100 scores. Aim for 60–90 seconds; this is an editorial impression, not a comprehensive economics assessment.

**Copy matching Quick answers** fills only blank On-camera prompts from the six corresponding Quick questions. It also fills blank classification tags and buyer context. Copied answers and classification tags carry provenance; it never overwrites existing On-camera answers or changes the original Quick review.

**Draft verdict from answers** builds an editable preview from the recorded grades, pricing labels, failed checks, and unresolved prompts. It runs locally, without an AI service or fresh website research. Edit the preview and explicitly use it as your finding. Existing written findings are preserved until you choose to replace them.

## Pricing-strategy labels

Every questionnaire has one main model selector, with optional entry-offer and packaging tags. Labels do not change scores.

| Model | What determines the bill |
| --- | --- |
| Flat-rate | Fixed price for a defined offer; recurring or one-time |
| Per user / seat | Number of people covered, including employees or learners |
| Usage-based | Consumed calls, tokens, minutes, credits, or other units |
| Outcome-based | Defined completed results or successful outcomes |
| Transaction fee / take rate | A transaction fee or a share of commercial transaction value |
| Hybrid | Multiple separately charged components; explain the mix in the evidence note |
| Not disclosed | Available information does not establish the billing basis |

**Billing unit:** Record the specific meter beside the model, such as task credits, student × subject, or resolved conversation. This is optional for existing reviews and is preserved in local saves, Quick-to-camera copying, reports, CSV exports, and JSON backups.

**Entry tags:** Waitlist / early access, Free audit / assessment, Free tier / freemium, Free trial, Paid trial / pilot, Paid from start, Demo / contact sales, Multiple entry routes, Not disclosed.

**Packaging tags:** Single offer, Tiered plans, Add-ons / modular, Custom package, Not disclosed.

**Payment frequency:** Subscription / recurring, Monthly, Annual, One-time, Multiple payment frequencies, Not disclosed.

**Usage mechanic:** Credits, Prepaid balance, Pay as you go, Included allowance, Combined usage mechanics, Not disclosed. These are optional descriptors, not additional pricing models. Describe licensing or other offer types in Core use case.

Example: **Free tier / freemium · Usage-based · Tiered plans**. Freemium is an entry offer, not a billing unit. Contact sales can still lead to a known seat or usage model. Bundled credits alone do not establish a hybrid model unless another separately charged component exists. Volume pricing within a usage model does not necessarily mean tiered packages. Record a supporting page or caveat with the classification.

Model IDs stay unchanged, so existing Flat fee and Per seat selections display the new names without changing review answers. The questionnaire text and scoring are unchanged in version 1.2.1. The panel uses the supplied UsageTap logo.

## List formats

Plain URLs, one per line:

```text
https://example.com
https://another-company.com
```

Names and optional references:

```text
Example | https://example.com | https://example.com/pricing
```

CSV:

```csv
company,website_url,pricing_url
Example,https://example.com,https://example.com/pricing
```

The existing project cohort CSV is also supported, including its `pricing_or_docs_url` header. Duplicate normalized URLs are skipped. The importer reports invalid rows rather than silently dropping companies.

## Scores and interpretation

Quick and Deep equally weight quality questions within each dimension. Score = `25 × (average answered rating − 1)`. On-camera displays its single quality rating directly as 1–5. Binary checks have separate pass/fail/unknown counts and are never folded into the quality average. Unknown and N/A do not lower the observed mean; the report shows coverage and a possible range for missing applicable answers. A weakest dimension is provisional unless the uncertainty ranges establish it. No overall score hides weaknesses, and scores from different depths are never blended.

The **Quick** scorecard evaluates discoverable offer design and financial-boundary disclosure. Missing public documentation can justify a low transparency score or failed disclosure check, but does not prove that an operational feature is absent. It does not score actual margins or assume customer ROI from marketing claims.

The **Deep** scorecard includes costs, value alignment, 10× economics, 100× usage exposure, and compromised-access liability. Use Unknown when those facts cannot be established. Model assumptions belong in the evidence field.

## Local data and backups

The extension uses **chrome.storage.local**, not Chrome sync. It requests only `storage` and `sidePanel` permissions. There are no content scripts, page scraping, analytics, external fonts, remote libraries, or uploads. Opening a company website uses Chrome’s normal website navigation. The HTML report contains no scripts or external assets; reference links open only if clicked.

Reviews persist across panel closure and browser restarts in this Chrome profile. Export JSON backups regularly: uninstalling the extension removes its stored data, and a different unpacked-folder path may get a different extension identity. A JSON restore replaces the local workspace after a confirmation. Restores require this rubric version, so incompatible files cannot silently reinterpret answers.

Updating from version 1.0: preserve the same installed folder path, replace its files with this release, then click **Reload** on its Chrome extensions card and reopen the panel. Existing Quick/Deep answers upgrade automatically without rescoring; old rubric 2.0 JSON backups also restore into the new version. Export a backup before changing your installed folder. Keep the folder path the same to preserve the extension identity.

## Validation

`node --test tests/model.test.mjs tests/background.test.mjs` exercises scoring, separate depths, missing evidence, imports, exports, backup validation, worker persistence, and navigation. A separate browser smoke test verifies the visible review and report flows against the packaged extension in an isolated test profile.

Chrome references: [side panels](https://developer.chrome.com/docs/extensions/reference/api/sidePanel), [local storage](https://developer.chrome.com/docs/extensions/reference/api/storage), and [loading unpacked extensions](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world).
