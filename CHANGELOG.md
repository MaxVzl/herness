# Changelog

## [0.10.0](https://github.com/MaxVzl/herness/compare/v0.9.1...v0.10.0) (2026-12-01)


### Features

* **mission-base-branch:** Mission base branch (`--base`) ([#48](https://github.com/MaxVzl/herness/issues/48)) ([0e09f49](https://github.com/MaxVzl/herness/commit/0e09f4902a1e9cd5b03471fed38d381d45a23213))

## [0.9.1](https://github.com/MaxVzl/herness/compare/v0.9.0...v0.9.1) (2026-12-01)


### Bug Fixes

* **langue-conversation:** Conversation language of the orchestrator ([#46](https://github.com/MaxVzl/herness/issues/46)) ([eeb2f02](https://github.com/MaxVzl/herness/commit/eeb2f02f14dbbed6774abc3cc81fc57833f4f73e))

## [0.9.0](https://github.com/MaxVzl/herness/compare/v0.8.2...v0.9.0) (2026-11-30)


### ⚠ BREAKING CHANGES

* **passage-anglais:** CLI commands renamed: valider→approve, refuser→reject, reprendre→resume, fermer→close, signaler→report, supprimer→delete, projet→project, mise-a-jour→update, statut→status, voir→show; options --porte→--gate, --redemarrer→--restart, --oui→--yes. Missions started with herness 0.8 or earlier must be finished with that version or closed.

### Code Refactoring

* **passage-anglais:** Passage de herness en anglais ([#42](https://github.com/MaxVzl/herness/issues/42)) ([f485da4](https://github.com/MaxVzl/herness/commit/f485da44e44fdecd6bdadb90cb5a12a94b480a5c))

## [0.8.2](https://github.com/MaxVzl/herness/compare/v0.8.1...v0.8.2) (2026-11-25)


### Bug Fixes

* **defauts-journal-erreurs:** Trois défauts du journal d'erreurs ([#43](https://github.com/MaxVzl/herness/issues/43)) ([84a31c7](https://github.com/MaxVzl/herness/commit/84a31c7a83ca2986879b4b80ae6a4d9ea682a3a1))

## [0.8.1](https://github.com/MaxVzl/herness/compare/v0.8.0...v0.8.1) (2026-11-20)


### Bug Fixes

* **cockpit-version-perimee:** Cockpit périmé : lancer la version installée et signaler la mise à jour ([3494735](https://github.com/MaxVzl/herness/commit/3494735074bce6bd9e192fcf41c2d41c45b68546))

## [0.8.0](https://github.com/MaxVzl/herness/compare/v0.7.0...v0.8.0) (2026-11-20)


### Features

* **remonter-erreurs-issues:** Remonter les erreurs de herness en issues GitHub ([745ceb2](https://github.com/MaxVzl/herness/commit/745ceb2b84b78eb8d9ced3e13f7fa3ed137be0b0))
* **remonter-erreurs-issues:** Remonter les erreurs de herness en issues GitHub ([2e375e8](https://github.com/MaxVzl/herness/commit/2e375e853eaf6520e1f20100c57ededa142884d8))

## [0.7.0](https://github.com/MaxVzl/herness/compare/v0.6.1...v0.7.0) (2026-11-17)


### Features

* **journal-erreurs-moteur:** Journal des erreurs de herness ([1107cff](https://github.com/MaxVzl/herness/commit/1107cff16290a8d6c4ecb7fc19a6ab0e8eb19aa4))
* **journal-erreurs-moteur:** Journal des erreurs de herness ([6b0f716](https://github.com/MaxVzl/herness/commit/6b0f7163ea3eb94bd9d827280999eea57117cc52))

## [0.6.1](https://github.com/MaxVzl/herness/compare/v0.6.0...v0.6.1) (2026-11-16)


### Bug Fixes

* trois défauts vus en mission : contrôle après rebase, nom de branche, diagnostiqueur ([#31](https://github.com/MaxVzl/herness/issues/31)) ([f154308](https://github.com/MaxVzl/herness/commit/f1543082bed8ef222f7446c74cee944ec2177c9e))
* trois défauts vus en mission : contrôle après rebase, nom de branche, diagnostiqueur (MAX-6) ([#30](https://github.com/MaxVzl/herness/issues/30)) ([d6c01c6](https://github.com/MaxVzl/herness/commit/d6c01c64800f473e7d9e112661c26c8162eb6119))

## [0.6.0](https://github.com/MaxVzl/herness/compare/v0.5.0...v0.6.0) (2026-11-05)


### Features

* installation par install.sh et herness mise-a-jour ([#27](https://github.com/MaxVzl/herness/issues/27)) ([#28](https://github.com/MaxVzl/herness/issues/28)) ([42251ed](https://github.com/MaxVzl/herness/commit/42251edebc5e9932a7fcc4c75310c8670469a3e2))

## [0.5.0](https://github.com/MaxVzl/herness/compare/v0.4.1...v0.5.0) (2026-11-05)


### Features

* l'orchestrateur peut rebaser et retoucher la branche une fois la PR ouverte ([1b15675](https://github.com/MaxVzl/herness/commit/1b15675da4ff0d832fc76798c6087a28c3817bb5))
* l'orchestrateur peut rebaser et retoucher la branche une fois la PR ouverte ([#19](https://github.com/MaxVzl/herness/issues/19)) ([0174b16](https://github.com/MaxVzl/herness/commit/0174b165b5fe8dd61c2cc97b4091fb36dade662d))

## [0.4.1](https://github.com/MaxVzl/herness/compare/v0.4.0...v0.4.1) (2026-11-05)


### Bug Fixes

* **liberer-agents-termines:** herness — arrêter les agents dès que leur travail est fini ([3741b90](https://github.com/MaxVzl/herness/commit/3741b905bd548b9254fcba8dce82ddea68ce86ae))
* **liberer-agents-termines:** herness — arrêter les agents dès que leur travail est fini ([3a1b45a](https://github.com/MaxVzl/herness/commit/3a1b45ac6983f08bd21cd4775ed85080e2a777f8))

## [0.4.0](https://github.com/MaxVzl/herness/compare/v0.3.1...v0.4.0) (2026-11-03)


### Features

* herness init crée la config d'un projet et propose de l'affiner avec Claude ([#16](https://github.com/MaxVzl/herness/issues/16)) ([ee9056f](https://github.com/MaxVzl/herness/commit/ee9056f3bf4ce04660b368980b49754453cb34e8))

## [0.3.1](https://github.com/MaxVzl/herness/compare/v0.3.0...v0.3.1) (2026-11-03)


### Bug Fixes

* fin d'agent prouvée par le compte rendu, libération des panneaux Claude ([#11](https://github.com/MaxVzl/herness/issues/11)) ([8f0d187](https://github.com/MaxVzl/herness/commit/8f0d18742143d6bb49f278ddd5bd9a40cbd4b0bc))

## [0.3.0](https://github.com/MaxVzl/herness/compare/v0.2.0...v0.3.0) (2026-11-03)


### Features

* note facultative au démarrage d'une mission (herness dev --note, cockpit +) ([#4](https://github.com/MaxVzl/herness/issues/4)) ([f598330](https://github.com/MaxVzl/herness/commit/f598330b1fada4adbd0fe6a820cd2f6ee22b0b46))


### Bug Fixes

* herness --version lit la version de package.json ([#6](https://github.com/MaxVzl/herness/issues/6)) ([3fa86ba](https://github.com/MaxVzl/herness/commit/3fa86bade8a06101dac14ab5bc541ab1e461b1be))
