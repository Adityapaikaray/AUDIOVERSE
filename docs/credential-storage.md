# User credential storage (Cloud KMS)

## Root cause

The provider-connect endpoint called `encryptSecret`, which required `ENCRYPTION_MASTER_KEY` to be present and at least 32 characters long. The Cloud Run service `audioverse-ai` did not have that variable. Its current environment variable list contains the SQL connection variables and `GEMINI_API_KEY`; the Secret Manager environment section is empty. The failure therefore occurred before a provider credential could be written to PostgreSQL.

The application now uses envelope encryption. It encrypts each credential with a fresh AES-256-GCM data key, then wraps that data key with Cloud KMS. PostgreSQL stores the encrypted envelope and the exact KMS key-version resource name. The Cloud Run service identity obtains Google access tokens through Application Default Credentials; there is no service-account key file or application master key.

The Cloud Run service is `audioverse-ai`, in project `absolute-age-dn96h`, region `asia-southeast1`. Cloud Run currently reports the service identity as the default Compute Engine service account. Confirm its exact email before granting access:

```sh
gcloud run services describe audioverse-ai \
  --project=absolute-age-dn96h \
  --region=asia-southeast1 \
  --format='value(spec.template.spec.serviceAccountName)'
```

If this prints an empty value, Cloud Run is using the project's default Compute Engine service account. Resolve its address with:

```sh
gcloud projects describe absolute-age-dn96h --format='value(projectNumber)'
```

The default service account is `<PROJECT_NUMBER>-compute@developer.gserviceaccount.com`.

## Provision KMS

Run these commands as a Google Cloud administrator with permission to enable APIs, create Cloud KMS resources, and grant key-level IAM. The agent could inspect Cloud Run but cannot edit the managed service or IAM policy from this environment.

```sh
gcloud services enable cloudkms.googleapis.com \
  --project=absolute-age-dn96h

gcloud kms keyrings create audioverse \
  --project=absolute-age-dn96h \
  --location=asia-southeast1

gcloud kms keys create user-provider-credentials \
  --project=absolute-age-dn96h \
  --location=asia-southeast1 \
  --keyring=audioverse \
  --purpose=encryption \
  --protection-level=software
```

After confirming the service-account email above, grant it only key-level encrypt/decrypt access:

```sh
gcloud kms keys add-iam-policy-binding user-provider-credentials \
  --project=absolute-age-dn96h \
  --location=asia-southeast1 \
  --keyring=audioverse \
  --member='serviceAccount:<CONFIRMED_CLOUD_RUN_SERVICE_ACCOUNT>' \
  --role=roles/cloudkms.cryptoKeyEncrypterDecrypter
```

## Configure Cloud Run

These settings are resource identifiers, not secrets. They can be regular Cloud Run environment variables:

```sh
gcloud run services update audioverse-ai \
  --project=absolute-age-dn96h \
  --region=asia-southeast1 \
  --update-env-vars=GOOGLE_CLOUD_PROJECT=absolute-age-dn96h,KMS_LOCATION=asia-southeast1,KMS_KEY_RING=audioverse,KMS_KEY_NAME=user-provider-credentials
```

Verify that the revision is ready and the variables are present:

```sh
gcloud run services describe audioverse-ai \
  --project=absolute-age-dn96h \
  --region=asia-southeast1 \
  --format='yaml(status.latestReadyRevisionName,status.conditions,spec.template.spec.serviceAccountName,spec.template.spec.containers[0].env)'
```

No service-account JSON key or KMS key material belongs in Cloud Run configuration. Cloud KMS manages its key material. The existing SQL credentials and managed Gemini API key should be moved to Secret Manager-backed Cloud Run references if they are currently plain environment values; keep their current names and values intact while making that change. This code does not need `ENCRYPTION_MASTER_KEY`.

## Database and rotation

The `user_provider_connections` table is owner-scoped by `user_id`, with a unique `(user_id, provider)` constraint. Its `encryption_key_version` stores the full KMS `CryptoKeyVersion` resource name. Existing AES-GCM ciphertexts remain readable during migration only while the previous `ENCRYPTION_MASTER_KEY` (at least 32 characters) is available through the runtime environment; the key is never written to source control. Every new credential save uses KMS envelope encryption. Replacing a credential uses the current KMS primary version. To rotate the Cloud KMS key, create and promote a new version; old versions must remain enabled for decrypt until all rows encrypted with them have been rewrapped or removed.

Credential retrieval selects by both authenticated user ID and provider. Normal connection-list responses contain only provider, masked key, status and timestamps. KMS failure logs contain only a diagnostic code, never credentials or access tokens.
