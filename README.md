<div align="center">

# PoE Lens

**AI는 복잡한 게임 메커니즘을 어디까지 정확하게 설명할 수 있을까, 그리고 신뢰할 수 있는 설명을 위해 시스템을 어떻게 설계해야 할까?**

![Java](https://img.shields.io/badge/Java-25-ED8B00?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.1.0-6DB33F?logo=springboot&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-26-339933?logo=nodedotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![Game](https://img.shields.io/badge/Path%20of%20Exile-1-8E2D2D)

</div>

---

> PoE Lens는 AI가 복잡한 도메인 지식을 어디까지 신뢰성 있게 다룰 수 있는지 경험하고 검증하기 위한 프로젝트입니다.
>
> Path of Exile 1(PoE 1)의 빌드와 메커니즘을 주제로, Path of Building(PoB) 내보내기 데이터를 분석하고 검토된 게임 메커니즘을 설명합니다.

## 이 프로젝트에서 확인하려는 것

```text
복잡한 입력 ──▶ 구조화된 분석 ──▶ 검증 가능한 설명
```

이 프로젝트는 단순히 AI에게 답변을 생성하게 하는 데서 그치지 않고, 다음 질문에 답하는 것을 목표로 합니다.

- AI는 서로 얽힌 규칙과 예외가 많은 정보를 어느 정도 복잡도까지 다룰 수 있는가?
- AI가 설명한 내용을 신뢰할 수 있게 만들려면 어떤 입력, 구조화, 검증 과정이 필요한가?
- 불확실한 정보와 검증된 정보를 어떻게 구분해 사용자에게 전달해야 하는가?

## 왜 Path of Exile 1인가

PoE 1의 빌드는 스킬 하나만으로 결정되지 않습니다. 스킬 젬과 보조 젬, 장비 옵션, 패시브 트리, 방어 계층, 자원 유지, 상태 이상 등 다양한 요소가 서로 영향을 주고받습니다. 따라서 AI가 복잡한 규칙을 해석하고 설명하는 능력을 시험하기에 적합한 주제입니다.

이 주제를 선택한 또 다른 이유는 작성자가 PoE 1을 좋아하고 기본적인 메커니즘을 이해하고 있어, AI의 설명을 직접 검증할 수 있기 때문입니다. 이는 그럴듯하지만 잘못된 설명을 걸러내고, 더 나은 분석 방식을 찾는 데 도움이 됩니다.

| PoE 1의 요소 | 분석에서 확인할 점 |
| --- | --- |
| 스킬 젬 · 보조 젬 | 피해 유형과 보조 효과의 상호작용 |
| 장비 · 옵션 | 빌드에 적용되는 조건부 수정자 |
| 패시브 트리 | 선택한 노드 사이의 연결과 우선순위 |
| 방어 · 자원 유지 | 생존성과 지속 운용을 위한 계층 구조 |

## 현재 기능

- 압축 PoB 코드, `pobb.in` 링크, 원본 XML 입력 지원
- 브라우저 `Web Worker`에서 원본 Path of Building `HeadlessWrapper.lua` 실행
- 고정된 PoB 원본 버전 `v2.67.2`와 Lua/WebAssembly 런타임 사용
- 현재 선택된 패시브 트리·스킬 세트·장비 세트, 활성 스킬, 계산 요약 추출
- 총 DPS, 생명력, 에너지 보호막, 유효 생명력 표시
- 활성 장비의 슬롯, 이름, 베이스, 희귀도, 옵션 표시
- Fireball·Arc의 확인된 규칙을 바탕으로 핵심 메커니즘, 주의점, 강화 우선순위 표시
- Spring Boot API에서 버전별 게임 정보 조회와 통합 검색 제공

### 버전 선택

- **빌드 분석**은 기본적으로 PoB 원본의 활성 패시브 트리를 사용합니다. 다른 버전을 선택하면 브라우저에서 PoB의 트리 변환 기능을 실행한 뒤 다시 계산합니다. 변경된 노드가 해제될 수 있습니다. 원본 코드, 장비·젬 데이터, 계산 엔진은 바뀌지 않습니다.
- **게임 정보 검색**은 기본적으로 DB의 최신 카탈로그를 사용합니다. 현재 3.29는 장비 베이스·젬·패시브·명시 옵션을 지원하고, 3.27과 3.28은 패시브만 제공합니다. 과거 버전에서 검색 결과가 없어도 최신 버전의 정보를 섞지 않습니다.
- `data/catalog/passive-only.json`에 과거 버전을 추가하면 데이터 생성 시 해당 PoB 트리에서 패시브 카탈로그를 추출합니다. 빌드 트리 선택 목록은 `web/public/pob/manifest.json`에서 읽습니다.

## 프로젝트 구조

```text
poe-lens/
├── web/       # React 화면, 브라우저 PoB 엔진과 자산 패커
├── api/       # Spring Boot 분석, 게임 정보 조회, 검색 API
├── worker/    # 로컬 원본을 공통 카탈로그로 변환하는 배치 작업
└── data/      # 입력 자료, 생성 스크립트, 버전별 카탈로그와 PoB 예제
```

### 게임 데이터 갱신

`web/pob/pob.lock`에서 브라우저 엔진 버전을 고정합니다. `worker/catalog.mjs`는
`web/public/pob/manifest.json`의 체크섬으로 PoB 자산을 검증하고,
`data/raw/assets/`의 기존 PoB·RePoE·PoEDB 이미지 자료와 결합합니다.
장비 베이스, 젬, 패시브 노드, 명시 옵션(`ModExplicit`)을 수록합니다.
한국어 검색 별칭은 `data/raw/aliases-ko.json`에 종류와 ID를 키로 등록합니다.

웹 의존성을 설치한 상태에서 저장소 루트에서 실행합니다.

```sh
node worker/catalog.mjs
node --test worker/catalog.test.mjs
python3 -B -m unittest discover -s data/scripts
```

- 원본을 바꾸면 위 명령으로 재생성하고 두 산출물을 함께 반영합니다. 외부 사이트에는 접속하지 않습니다.
- 웹은 `data/catalog/icons.json`만 번들에 포함합니다. 장비는 PoB 베이스명, 젬은 메타데이터 ID로 조회합니다.
- API 빌드는 `data/catalog/<버전>/catalog.json`을 JAR에 포함합니다. 서버 시작 시 `game_version`과 `game_entry` 테이블을 생성하고 새 버전을 적재합니다. 체크섬이 바뀌면 해당 버전의 행만 트랜잭션 안에서 교체합니다. 카탈로그 수정은 입력 파일에 반영해야 다음 배포에도 유지됩니다.
- `gamedata`가 데이터 조회를 담당합니다. `search`에서 입력을 검증한 후 `GameDataService`를 호출합니다. 웹 클라이언트는 `web/src/api/analysis.ts`에 있습니다.

### 게임 정보 및 검색 API

| GET 요청 예시 | 응답 내용 |
| --- | --- |
| `/api/game/versions` | 최신순 버전 목록 |
| `/api/game/gems/SkillGemFireball?version=3.29` | 지정 버전의 젬 상세 정보 |
| `/api/search?q=fire&limit=10` | 통합 검색 |
| `/api/search/passives?q=chaos&version=3.28` | 특정 버전의 패시브 검색 |
| `/api/search/items?q=boots&category=boots` | 장비 카테고리 필터 |
| `/api/search/autocomplete?q=화염` | 이름 또는 ID의 시작 부분이 일치하는 항목 |

상세 조회와 종류별 검색에는 `items`, `gems`, `passives`, `modifiers`를 사용합니다.
검색 결과의 `type`과 `id`로 상세 조회할 수 있습니다. 버전을 생략하면 DB의 최신 버전을 사용합니다.
검색어는 1~100자, 결과 수는 기본 20개이고 최대 100개입니다. 성공 응답은 공통 형식의 `returnObject`에 담깁니다.

## 설계 원칙

### 검증된 정보와 미확인 정보를 분리합니다

게임 메커니즘은 패치 버전, 조건, 예외에 크게 영향을 받습니다. 그래서 이 프로젝트는 카탈로그에 검토된 근거가 있는 항목만 설명하고, 정보가 없는 항목은 미확인으로 표시합니다.

### 재현 가능한 분석을 우선합니다

PoB 원본 버전과 자산을 고정하고, 브라우저에서 같은 입력을 같은 PoB 엔진으로 분석합니다. 같은 입력에 대해 일관된 결과를 얻고, 어떤 근거를 바탕으로 설명했는지 추적하기 위해서입니다.

### 복잡도를 단계적으로 확장합니다

처음부터 모든 PoE 메커니즘을 해석하려 하지 않습니다. 스킬, 아이템, 방어, 자원 유지처럼 분석 단위를 확장하며, 각 단계에서 AI가 정확하게 다룰 수 있는 범위와 필요한 검증 방식을 확인합니다.

## 한계와 다음 단계

- 패시브 트리의 선택 노드와 연결 정보는 추출하지만, 화면 렌더링은 진행 중입니다.
- 현재 메커니즘 카탈로그의 범위가 매우 제한적이며, 빌드 인사이트 규칙은 Fireball과 Arc에 집중되어 있습니다.
- API 카탈로그와 브라우저 PoB 분석은 모두 존재하지만, 단일한 최종 분석 파이프라인으로 완전히 통합되지는 않았습니다.
- 게임 데이터는 버전 의존적이므로, 카탈로그 항목을 추가하거나 갱신할 때 근거와 검토 상태를 함께 관리해야 합니다.

앞으로는 검토된 메커니즘 카탈로그를 확장하고, 빌드의 방어·자원 유지·아이템·패시브 트리 상호작용을 단계적으로 분석할 예정입니다.

## 저작권 및 비공식 프로젝트 안내

Path of Exile 및 관련 게임 데이터·이미지·상표의 권리는 **Grinding Gear Games**에 있습니다.

PoE Lens는 비상업적으로 운영되는 비공식 팬 프로젝트이며, Grinding Gear Games와 제휴·승인·후원 관계가 없습니다.

> This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

게임 관련 콘텐츠를 사용할 때는 [Path of Exile 이용약관](https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy)을 확인해 주세요. 분석 결과는 참고용이며 게임 업데이트에 따라 달라질 수 있습니다.

프로젝트에 포함된 Path of Building 관련 자산에는 해당 프로젝트의 별도 라이선스가 적용됩니다. 자세한 내용은 [PoB 라이선스](web/public/pob/LICENSE.md)를 확인해 주세요.
