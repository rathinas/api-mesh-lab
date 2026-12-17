# Adobe API Mesh

API Mesh enables developers to integrate third-party APIs with other Adobe products, like App Builder, Adobe IO Gateway, or other serverless technologies.

Use this repo to bootstrap Adobe API Mesh development with ease. Use this repo to test, create and maintain meshes on your local and GitHub codespaces.

This repo comes with all the files and dependencies necessary to get started with API Mesh.

1. `mesh.json` - sample mesh config with a single source
2. `.env` - environment file with variables for the config presented in mesh.json
3. `package.json` - dependencies and scripts to test and deploy meshes
4. `.vscode/launch.json` - VS Code configuration to setup debugging out of the box. This applies to VS Code on local machines or Codespaces on Github.com
5. `.devcontainer/devcontainer.json` - Codespaces configuration to setup dev container out of the box. This config will help setup the packages and build the mesh config automatically. As a bonus it also sets up port-forwarding so you can use your favourite GraphQL interface to practice the mesh
6. `.github/workflows/` - GitHub workflows that validate pull requests and deploy reviewed commits (see [GitHub Workflows](#github-workflows))

# Local Dev

`yarn start mesh.json` - to start the local dev server in watch mode

`yarn debug mesh.json` - to start the local dev server in debug mode

`yarn aio api-mesh run mesh.json` - to start the local dev server in non-watch mode

`yarn aio api-mesh run mesh.json --debug` - to start the local dev server in non-watch debug mode

`yarn test:perf` - to start the Performance Testing process locally for development. Make sure to update the `MESH_ENDPOINT` in the `test:perf` command located in the `package.json`

# GitHub Workflows

| Workflow | Trigger | Adobe credentials | Purpose |
|---|---|---|---|
| `validate.yaml` | Pull requests to `main`; called by the deploy workflows | None | `npm ci`, parse `mesh.json` and JSON fixtures, `node --check` hooks and resolvers, `npm test`, gitleaks secret scan |
| `deployMesh.yaml` | Push to protected `main`, or manual run on `main` | `development` or `stage` environment | Validate, then deploy with `reusable-deploy-mesh.yaml` |
| `promoteMesh.yaml` | Published release or manual promotion of a `v*` tag on `main` | `production` environment (required reviewers) | Validate, then deploy the tagged commit |
| `reusable-deploy-mesh.yaml` | Called only | Environment named by the caller | Authenticate, select the workspace, `aio api-mesh:update`, wait for status, smoke query, release evidence |

Run the pull request checks locally with `npm ci`, `npm run validate`, `npm test` and `npm run scan:secrets` (needs [gitleaks](https://github.com/gitleaks/gitleaks)).

## GitHub Environments

Create the environments `development`, `stage` and `production` under **Settings > Environments**. Do not keep Adobe credentials as repository secrets.

- Deployment branches and tags: `development` and `stage` allow only `main`; `production` allows only `main` and tags matching `v*`, and has required reviewers.
- Protect `main` with required pull request reviews and the `Validate mesh config, hooks and secrets` status check.

Each environment needs these values from the workspace JSON downloaded from the Adobe Developer Console (see the [CI/CD guide](https://developer.adobe.com/graphql-mesh-gateway/mesh/best-practices/cicd)):

| Kind | Name | Value |
|---|---|---|
| Secret | `CLIENTID` | `client_id` |
| Secret | `CLIENTSECRET` | `client_secret` |
| Secret | `TECHNICALACCID` | `technical_account_id` |
| Secret | `TECHNICALACCEMAIL` | `technical_account_email` |
| Secret | `IMSORGID` | `ims_org_id` |
| Secret | `PARTNER_API_TOKEN` | Value for `context.secrets.PARTNER_API_TOKEN` in `mesh.json` |
| Secret | `MESH_SMOKE_AUTHORIZATION` | `Authorization` header value sent by the smoke query (the `beforeAll` hook requires one) |
| Variable | `ORGID` | `project` > `org` > `id` |
| Variable | `PROJECTID` | `project` > `id` |
| Variable | `WORKSPACEID` | Required for `stage` and `production`: `project` > `workspace` > `id`. Development is pinned to `meshdev` (`4566206088345871116`) in the reusable workflow. |
| Variable | `COMMERCE_ENDPOINT` | Written to the temporary env file as `COMMERCE_ENDPOINT` for `{{env.COMMERCE_ENDPOINT}}` |

The mesh must already exist in each workspace; the workflow only runs `aio api-mesh:update`. Each run uploads a `release-evidence-<environment>-<sha>` artifact with the commit, workflow run, mesh status and smoke result.

Pushes to `main` and manual runs targeting `development` update the existing mesh in `meshdev` (`4566206088345871116`), regardless of the `WORKSPACEID` GitHub variable. Set the `development` environment's credentials, `ORGID` and `PROJECTID` for access to that workspace. Manual runs targeting `stage` and production promotions continue to use their environment's `WORKSPACEID`.

# Documentation

Check out the [documentation](https://developer.adobe.com/graphql-mesh-gateway/mesh/basic/create-mesh/) for further details on how to create and maintain meshes.
