# 이모스트 스마트스토어 상품명 검수기

상품 페이지·상세페이지 캡처를 올리면 Claude가 내용을 읽고 네이버 스마트스토어에 맞는 상품명 3안과 태그 10개를 만들어 주는 사내용 도구입니다.

## 구성
| 파일 | 역할 |
|---|---|
| `index.html` | 화면 전체 (실시간 규칙 검사, 이미지 업로드, 추천안, 작업 기록) |
| `api/claude.js` | Claude API 중계 함수. API 키는 서버에만 있고 브라우저로 나가지 않음 |
| `vercel.json` | 함수 실행 시간(60초), 보안 헤더, 검색엔진 노출 차단 |

## Vercel 환경변수 (필수)
| 이름 | 값 |
|---|---|
| `ANTHROPIC_API_KEY` | Anthropic 콘솔에서 발급한 API 키 |
| `APP_PASSWORD` | 직원에게 나눠 줄 사내 접속 코드 |
| `ANTHROPIC_MODEL` | (선택) 기본값 `claude-sonnet-5-5` |

환경변수를 바꾼 뒤에는 Vercel에서 **Redeploy** 해야 적용됩니다.

## 작동 방식
- claude.ai 아티팩트로 열면 내장 Claude와 팀 공유 기록을 사용합니다.
- Vercel 등 일반 웹사이트로 열면 `/api/claude`를 거쳐 Claude API를 쓰고, 기록은 각자 브라우저에 저장됩니다.

## 수정·배포
`main` 브랜치에 push하면 Vercel이 자동으로 다시 배포합니다.
