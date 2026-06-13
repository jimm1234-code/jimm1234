# 문화콘텐츠학 박사과정 진학동기 Q-sort 홈페이지

## 홈페이지 구성

- `/`: 참여자용 Q-sort 설문 홈페이지
- `/admin`: 비밀번호로 보호되는 연구자 관리 화면
- `/api/responses`: 검증된 설문 응답 저장 API
- `/api/admin/*`: 응답 목록, 상세 조회, CSV 내보내기, 삭제 API

## 주요 기능

- 연구 참여 안내 및 동의
- 참여자 배경정보 입력
- Q진술문 40개 사전분류
- `-4~+4` 강제분포 Q-sort: `2-4-5-6-6-6-5-4-2`
- 양극단 진술문 사후질문
- 서버 응답 저장 및 중복 참여자 코드 차단
- 관리자 로그인, 응답 현황·상세 조회, 전체 CSV 내보내기, 응답 삭제
- 서버 오류 시 참여자별 JSON·CSV 백업 다운로드

## 로컬 실행

프로젝트 루트에서 다음 스크립트를 실행하고 관리자 비밀번호를 입력합니다.

```powershell
.\start-homepage.ps1
```

- 설문 홈페이지: `http://localhost:8000`
- 관리자 화면: `http://localhost:8000/admin`

응답은 기본적으로 프로젝트 루트의 `.survey-data/responses.json`에 저장되며 Git에 포함되지 않습니다.

## 권장 공개 홈페이지 배포: GitHub Pages + Supabase

이 방식에서는 GitHub Pages가 홈페이지를 항상 제공하고, Supabase가 응답 저장과 관리자 인증을 담당합니다.

1. Supabase SQL Editor에서 프로젝트 루트의 `supabase-schema.sql`을 실행합니다.
2. Supabase Authentication > Users에서 관리자 이메일 사용자를 생성합니다.
3. 생성된 사용자의 UUID를 아래 SQL에 넣어 SQL Editor에서 실행합니다.

```sql
insert into public.qsort_admins (user_id) values ('관리자-auth-user-uuid');
```

4. Supabase Project Settings > API에서 Project URL과 `anon` public key를 확인합니다.
5. `survey-site/config.js`에 두 값을 입력합니다.

```js
window.QSORT_CONFIG = {
  supabaseUrl: "https://YOUR_PROJECT.supabase.co",
  supabaseAnonKey: "YOUR_ANON_PUBLIC_KEY"
};
```

6. GitHub 저장소의 기본 브랜치를 `main`으로 설정하고 코드를 푸시합니다.
7. GitHub 저장소 Settings > Pages > Source를 **GitHub Actions**로 설정합니다.
8. Actions의 `Deploy Q-sort homepage` 실행이 완료되면 Pages 주소로 접속합니다.

Supabase의 `anon` key는 브라우저 공개용 키입니다. `service_role` 키는 절대 `config.js`에 넣지 마세요.

## 대안 공개 배포: Render

프로젝트 루트의 `render.yaml`은 Render 배포용 Blueprint입니다.

1. 이 프로젝트를 비공개 GitHub 저장소에 올립니다.
2. Render에서 **New Blueprint**를 선택하고 저장소를 연결합니다.
3. `ADMIN_PASSWORD`에 추측하기 어려운 관리자 비밀번호를 설정합니다.
4. 배포 후 제공되는 HTTPS 주소를 참여자에게 전달합니다.
5. 필요하면 Render 설정에서 별도 도메인을 연결합니다.

`DATA_DIR=/var/data`와 영구 디스크가 설정되어 있어 서버 재배포 후에도 응답이 유지됩니다. Render 영구 디스크 요금제와 백업 정책은 배포 전에 확인해야 합니다.

## 실제 조사 전 필수 확인

- 연구윤리 승인 내용, 연구자 연락처, 개인정보 처리방침 확정
- 참여자 코드 발급 및 관리 방식 확정
- 관리자 비밀번호 변경
- 실제 참여자가 아닌 시험 응답 삭제
- 관리자 화면에서 정기적으로 CSV 백업
- 모바일·데스크톱 예비조사 수행

실명 대신 참여자 코드를 사용하는 것을 권장합니다. 이름과 코드 대응표가 필요하다면 설문 응답 데이터와 분리하여 보관하세요.
