# 기술 설계 (TDD)

> 기록 기준: 2026-11-28 KST · 문서 v0.1 · 원본 모델 prototype-v1.0 / 밴드 프로필 v0.3 / 문항 1.0-draft.

## 직접 확인된 구조
```text
 data/model.json       # 지표, 버전, 척도, 가중치
 data/questions.json   # 24문항 원문·방향·유형
 data/bands.json       # 12밴드 프로필, 키워드, 임시 테마
 src/scoring.mjs       # 순수 JS 계산 모듈
 tests/scoring.test.mjs # Node 내장 테스트 9개
```
첨부에 HTML/CSS/브라우저 상태관리/이미지 파일은 없다. 실제 Work 웹앱 구조와 프레임워크는 확보 전 미확인. 원래 구현 목표는 HTML/CSS/JS ES Modules + JSON, 정적 HTTP, 상대 경로, CDN/백엔드/키 없이 실행, GitHub Pages 호환이었다. 아래 UI 설계는 인터페이스 계약/권장 구조이지 실제 파일 목록이 아니다.

## 모듈/API
| 함수 | 입력 | 결과 |
|---|---|---|
| buildProfile | answers, questions, model | profile:{V[6],T[3],M[6]}, responseDifferences |
| areaScore | user, band, group, model | 영역 점수 또는 null |
| rankBands | profile, bands, model | rows, areaWinners, effectiveWeights, neutral, nearTop |
| recommend | answers, questions, bands, model | buildProfile과 rankBands의 합성 결과 |

`answers`는 Q01~Q24 키와 1~5 정수(음악 모름 null). `rows`는 id,name,parts:{V,T,M},score,rank; `areaWinners`는 그룹별 밴드 ID 배열; `nearTop`도 ID 배열; `effectiveWeights`는 실제 사용 비율. `responseDifferences`는 V/T 축별 차이. 예외 메시지 처리 후 UI에서 해당 문항으로 안내. 원본 모듈에 UI/네트워크/저장 의존성 없음.

## 상태/컴포넌트 계약 (제안)
- QuizController: `opening → quiz → analysis → transition → result` 상태 및 현재 문항, 응답, 재검사 처리. 영역 전환은 화면 표현이며 계산 입력과 분리.
- StorageAdapter: 버전, 응답, 현재 문항을 로컬 저장. 예시 스키마 `{version, answers, currentIndex}` (실제 키 이름 미확인); 잘못된 JSON/버전 불일치/범위 오류 안전 초기화, 저장 실패에도 세션 동작. 새로고침 복원 시 명시적 null 보존. 재검사 시 프로젝트 관련 키만 삭제.
- ResultView: recommend 반환값 기반 순위, 설명, 최애 비교. 최애 변경은 재계산 없이 표현만 갱신.
- Theme/Transition: 디자인 토큰과 band ID 기반 연출을 분리. 타이머 취소, 접근성, 로고 미확보 fallback.
- DebugView: 원본 응답, 정·역채점, 15축, 영역별/전체 점수, JSON 복사. 일반 화면에서 숨김.

## 실행/배포 및 버전 관리
이번 원본은 `node --test tests/scoring.test.mjs`만 실행 가능. UI 확보 후 정적 구조가 확인되면 `python -m http.server 8000` 후 `http://localhost:8000/`로 접근하는 방식을 검토한다. 실제 웹앱에 빌드가 필요하면 기존 스크립트로 문서 수정. 배포 전 상대 경로, JSON 로딩, 이미지 권리, 개인정보 및 모바일 테스트 확인. Git에 원본과 최신 앱 커밋을 분리해 보존하고 실제 태그와 변경 이력을 기록한다.

## 알려진 기술 검토 사항
현재 계산 코드의 tie 판정은 인접 원점수 기준으로 연쇄 공동 순위가 가능하다. 일반 입력에서 문제라고 단정하지 않으며 필요시 명세 비교. `rankBands`의 입력 프로필 검증은 있으나 원본 밴드 데이터의 스키마/빈 배열 자체는 완전 검증하지 않는다. UI 저장 스키마 및 접근성 구현은 실제 소스 확보 후 확인한다.
