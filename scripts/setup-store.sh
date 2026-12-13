#!/usr/bin/env bash
set -euo pipefail

project=${1:?Pass the Google Cloud project ID}
repo=amsourav/gyfter-card-fill
pool=card-autofill
account=card-autofill-store
email="$account@$project.iam.gserviceaccount.com"
number=$(gcloud projects describe "$project" --format='value(projectNumber)')
identity="projects/$number/locations/global/workloadIdentityPools/$pool"

gcloud services enable chromewebstore.googleapis.com iam.googleapis.com \
  iamcredentials.googleapis.com sts.googleapis.com --project="$project"

if ! gcloud iam service-accounts describe "$email" --project="$project" >/dev/null 2>&1; then
  gcloud iam service-accounts create "$account" --project="$project"
fi

pools=(gcloud iam workload-identity-pools)
location=(--project="$project" --location=global)
if ! "${pools[@]}" describe "$pool" "${location[@]}" >/dev/null 2>&1; then
  "${pools[@]}" create "$pool" "${location[@]}"
fi

provider=(github "${location[@]}" --workload-identity-pool="$pool")
operation=create-oidc
if "${pools[@]}" providers describe "${provider[@]}" >/dev/null 2>&1; then
  operation=update-oidc
fi
condition="assertion.repository_id == '1493808696' && assertion.repository_owner_id == '3822880'"
condition+=" && assertion.ref == 'refs/heads/main' && assertion.workflow_ref == '$repo/.github/workflows/build.yml@refs/heads/main'"
condition+=" && assertion.environment == 'chrome-web-store'"
"${pools[@]}" providers "$operation" "${provider[@]}" \
  --issuer-uri=https://token.actions.githubusercontent.com \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository_id=assertion.repository_id" \
  --attribute-condition="$condition"

for attempt in 1 2 3 4; do
  if gcloud iam service-accounts add-iam-policy-binding "$email" --project="$project" \
    --role=roles/iam.workloadIdentityUser \
    --member="principalSet://iam.googleapis.com/$identity/attribute.repository_id/1493808696"; then
    break
  fi
  if [[ $attempt == 4 ]]; then exit 1; fi
  sleep $((attempt * 10))
done

echo "CWS_PROVIDER=$identity/providers/github"
echo "CWS_SERVICE_ACCOUNT=$email"
