# Code signing policy

Free code signing for Windows is provided by [SignPath.io](https://about.signpath.io), with a certificate from the [SignPath Foundation](https://signpath.org).

## What is signed

- **Windows:** `Chairminus.exe`, inside `Chairminus-<version>-win32-x64.zip` on the [releases page](https://github.com/francoatmega/chairminus/releases). It is signed with an Authenticode certificate issued to the SignPath Foundation.
- **macOS:** the disk images are not signed or notarized yet, so Gatekeeper warns when the app is opened for the first time.

Only files built from this repository's source code are signed. Third-party binaries are never signed under this project.

## How a release is signed

Signed binaries come only from the **Release** workflow in GitHub Actions ([`.github/workflows/release.yml`](../.github/workflows/release.yml)), running on GitHub-hosted runners from a tagged commit on `main`:

1. The workflow builds and packages the Windows app from the tagged source.
2. It uploads the unsigned app as a workflow artifact and sends a signing request to SignPath. SignPath checks that the artifact came from this repository's workflow.
3. An approver reviews the request on SignPath and approves it. Nothing is signed without that approval.
4. The workflow downloads the signed `Chairminus.exe`, zips it and publishes it in the GitHub release.

Binaries built anywhere else, including on a developer's computer, are never signed.

## Team roles

| Role | Who | Responsibility |
|---|---|---|
| Committers and reviewers | [Members of the repository](https://github.com/francoatmega/chairminus/graphs/contributors) with write access | Review and merge pull requests into `main` |
| Approvers | [@francoatmega](https://github.com/francoatmega) | Run the Release workflow and approve each signing request on SignPath |

Every committer and approver must use multi-factor authentication on GitHub and on SignPath. Contributions from people outside the team go through a reviewed pull request before they reach `main`.

## Privacy policy

This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it.

Chairminus connects only to the database servers (and SSH hosts) that you configure, when you open a connection. It has no telemetry, crash reporting or automatic update checks. Saved connections and passwords stay on your computer; passwords are encrypted with the operating system's protected storage. Links are opened in your browser only when you click them.

## Verifying a download

On Windows, in PowerShell, after unzipping:

```powershell
Get-AuthenticodeSignature .\Chairminus-win32-x64\Chairminus.exe
```

`Status` should be `Valid` and the signer should be the SignPath Foundation. You can also open the file's **Properties → Digital Signatures** tab.

## Setting up signing (maintainers)

The workflow signs the Windows build only when the repository variable `SIGNPATH_ORGANIZATION_ID` is set; otherwise it publishes the zip unsigned. After the SignPath Foundation approves the project:

1. On [app.signpath.io](https://app.signpath.io), in the project, add GitHub.com as a **Trusted Build System** and link it to this repository.
2. Create an artifact configuration with the slug `windows-zip`, using [`.signpath/artifact-configuration.xml`](../.signpath/artifact-configuration.xml).
3. Create a CI user (or use your own) and copy its API token. The user needs submitter rights on the `release-signing` policy.
4. In the GitHub repository settings, under **Secrets and variables → Actions**, add:
   - secret `SIGNPATH_API_TOKEN`: the API token;
   - variable `SIGNPATH_ORGANIZATION_ID`: the organization ID shown on SignPath.
   - Optional variables if your slugs differ from the defaults: `SIGNPATH_PROJECT_SLUG` (`chairminus`), `SIGNPATH_SIGNING_POLICY_SLUG` (`release-signing`), `SIGNPATH_ARTIFACT_CONFIGURATION_SLUG` (`windows-zip`).
5. Run the Release workflow. The Windows job waits until the signing request is approved on SignPath (for up to an hour).
