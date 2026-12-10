import {RELEASE_EVIDENCE} from "../shared/release-evidence-data.js";
import {auditLegacyReleaseEvidence} from "../backend/release-reference-audit.js";
console.log(JSON.stringify(auditLegacyReleaseEvidence(RELEASE_EVIDENCE),null,2));
