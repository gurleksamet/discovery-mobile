# CKAN response contract experiment — 2026-12-17

Queue baseline: 0. Isolated synthetic test only; no live catalog writes. Source: https://docs.ckan.org/en/latest/api/ . HTTP 200 alone is insufficient. 403/429 defer without bypass. Baseline HTTP-only classifier: 1/6; contract classifier: 6/6. No live yield measured. Handoff: validate response before parsing, retain error state, respect Retry-After, never promote dataset metadata as Instagram evidence.

```js
function classify(x){if(x.status===403||x.status===429)return "defer";if(x.status!==200||x.body?.success!==true)return "failure";const r=x.body.result;if(!r||!Number.isInteger(r.count)||r.count<0||!Array.isArray(r.results)||r.results.length>r.count)return "failure";return r.results.length?"data":"empty"}
const cases=[{"status":200,"body":{"success":false}},{"status":429},{"status":200,"body":{"success":true,"result":{"count":1,"results":[{"id":"synthetic-1"}]}}},{"status":200,"body":{"success":true,"result":{"count":0,"results":[]}}},{"status":200,"body":{"success":true,"result":{"results":"bad"}}},{"status":403}];
const expected=["failure","defer","data","empty","failure","defer"];
if(JSON.stringify(cases.map(classify))!==JSON.stringify(expected)) throw Error('regression');
```
