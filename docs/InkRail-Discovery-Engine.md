# InkRail Discovery Engine — Implementation Blueprint

> Tài liệu giao việc cho Codex. Mục tiêu: xây dựng hệ thống khám phá, phân loại, xếp hạng và đề xuất truyện cho InkRail, tham khảo KOMA nhưng giữ nguyên nhận diện và kiến trúc hiện tại của InkRail.

## 1. Nhiệm vụ và nguyên tắc

- Audit repository hiện tại trước khi viết code: framework, router, source adapter, database, cache, authentication, UI components, i18n, test và deployment.
- Tái sử dụng kiến trúc hiện có; không tự ý đổi stack, thay toàn bộ homepage, thêm Redis/database mới hoặc migration phá vỡ dữ liệu.
- Kiểm tra tài liệu MangaDex hiện hành tại https://api.mangadex.org/docs/ và https://api.mangadex.org/docs/swagger.html trước khi dùng endpoint, tham số, cache hoặc hình ảnh. Tuân thủ điều khoản sử dụng, quyền nội dung, attribution, rate limit và yêu cầu đối với ảnh. Không vượt qua hạn chế truy cập hoặc rehost nội dung không được phép.
- Không hardcode danh sách manga, rating, thứ hạng hay số lượt đọc giả trong production.
- Không gọi API nguồn trực tiếp từ nhiều component; gom qua source adapter/service và cache phù hợp.
- Không merge/deploy production hoặc thay đổi secrets nếu chưa được yêu cầu. Không ghi token vào log.

## 2. Reference: KOMA

Reference: https://komanga.site/en ; https://komanga.site/en/genre/action ; https://komanga.site/en/genre/romance

Theo điều tra trước đó, UUID của một số manga KOMA trùng MangaDex; trang chủ có danh sách truyện nổi bật và điểm đánh giá; thứ tự không giảm dần theo rating hiển thị; có trang genre và ngôn ngữ riêng. Đây là các dấu hiệu về nguồn metadata và cách tổ chức catalog, không phải bằng chứng về API nội bộ.

Chưa xác minh: công thức ranking, nguồn ảnh chapter, cache, database, tracking, API trung gian. Codex cần kiểm chứng lại các reference công khai nếu có quyền truy cập; không suy diễn thành sự thật hoặc sao chép dữ liệu/branding của KOMA. Nếu không thể kiểm tra browser/network, ghi rõ hạn chế.

## 3. Phạm vi chức năng

| Section | Logic mục tiêu | Nguồn |
|---|---|---|
| Featured | Tuyển chọn có cấu hình, chỉ hiển thị truyện có chapter phù hợp | Metadata + editorial config |
| Most Popular | Tổng lượt theo dõi giảm dần | MangaDex |
| Top Rated | Điểm đánh giá, ưu tiên Bayesian khi có | MangaDex |
| Latest Updates | Chapter mới theo ngôn ngữ đọc, gom nhóm theo manga | Chapter feed |
| Recently Added | Ngày tạo catalog giảm dần | MangaDex |
| Completed / Ongoing | Trạng thái xuất bản | MangaDex |
| Explore Genres | Tag UUID và slug ổn định, hỗ trợ nhiều tag | MangaDex |
| Manga / Manhwa / Manhua | Phân loại gần đúng theo ngôn ngữ gốc, ghi rõ ngoại lệ | Metadata |
| Trending 24h / 7d / 30d | Hoạt động thực tế trong từng cửa sổ thời gian | InkRail events |
| For You | Sở thích và lịch sử đọc, có fallback | InkRail + metadata |

Phân biệt UI locale và chapter language. EN/VI là ngôn ngữ bản dịch, không phải ngôn ngữ gốc. Không hiển thị nhãn có bản dịch nếu chưa có dữ liệu xác nhận. Completed là trạng thái xuất bản, không đảm bảo bản dịch đã hoàn tất.

## 4. Kiến trúc mục tiêu

```mermaid
flowchart TD
  A[MangaDex API] --> B[Source Adapter]
  B --> C[Normalize and filter]
  D[InkRail activity events] --> E[Ranking service]
  C --> E
  C --> F[Cache / persistence]
  E --> F
  F --> G[Discovery API / server service]
  G --> H[Homepage / Explore / Rankings / Genres]
```

Các module logic (tên thư mục chỉ là gợi ý, thích ứng repo): `source-adapter`, `catalog-service`, `discovery-service`, `ranking-service`, `genre-service`, `activity-service`, `recommendation-service`, `cache`, `discovery-ui`.

### Data contract đề xuất

```ts
interface DiscoveryManga {
  id: string;
  source: string;
  sourceId: string;
  slug: string;
  title: string;
  coverUrl: string | null;
  originalLanguage: string | null;
  availableLanguages: string[];
  status: string | null;
  tags: { id: string; slug: string; name: string }[];
  rating: number | null;
  follows: number | null;
  latestChapter: { id: string; number: string | null; language: string; publishedAt: string } | null;
}
interface DiscoveryPage {
  items: DiscoveryManga[];
  nextCursor: string | null;
  updatedAt: string;
  stale: boolean;
}
```

Không biến null thành 0 rating. Dedupe theo source + sourceId; không merge các nguồn chỉ dựa trên tên truyện. Chuẩn hóa title fallback, cover fallback, chapter số lẻ, chapter không số, chapter trùng bản dịch, ngày UTC và tie-break ổn định.

## 5. MangaDex integration

Các query dưới đây là ứng viên triển khai, cần xác minh bằng OpenAPI hiện hành và smoke test trước khi chốt.

| Mục đích | Endpoint / tham số ứng viên |
|---|---|
| Catalog | `GET /manga` |
| Popular | `order[followedCount]=desc` |
| Top Rated | `order[rating]=desc` |
| Recently Added | `order[createdAt]=desc` |
| Genre tags | `GET /manga/tag` |
| Genre filter | `includedTags[]=<uuid>` |
| Translation filter | `availableTranslatedLanguage[]=vi` hoặc `en` |
| Original language | `originalLanguage[]=ja`, `ko`, `zh` (kiểm tra mã khác nếu có) |
| Status | `status[]=completed` hoặc `ongoing` |
| Demographic | `publicationDemographic[]=shounen` ... |
| Cover relationship | `includes[]=cover_art` |
| Manga statistics | `GET /statistics/manga` (kiểm tra batch params) hoặc `GET /statistics/manga/{id}` |
| Chapter feed | `GET /chapter` hoặc `GET /manga/{id}/feed` |

Ví dụ query genre (không hardcode UUID):

```ts
const params = new URLSearchParams();
params.append('includedTags[]', genreId);
params.append('availableTranslatedLanguage[]', language);
params.append('order[followedCount]', 'desc');
params.append('includes[]', 'cover_art');
params.set('limit', '24');
```

Latest Updates: không chỉ dựa vào `order[latestUploadedChapter]` của manga vì chapter mới nhất có thể thuộc ngôn ngữ khác. Lấy feed chapter theo `translatedLanguage[]`, kiểm chứng sort theo publish/readable timestamp được API hỗ trợ, gom theo manga, chọn chapter khả dụng mới nhất, batch hydrate metadata/statistics. Xử lý external chapters và nội dung không khả dụng đúng chính sách. Tránh N+1 và pagination mất truyện khi dedupe.

Content rating filter theo chính sách InkRail và người dùng; mặc định an toàn. Tôn trọng giới hạn API: timeout, retry giới hạn với exponential backoff/jitter cho lỗi tạm thời, tôn trọng Retry-After, concurrency limit; không retry vô hạn.

## 6. Internal API

Áp dụng theo router hiện có; nếu ứng dụng dùng server components/service calls, không bắt buộc tạo HTTP endpoint dư thừa.

```http
GET /api/discovery/home?lang=vi
GET /api/discovery/popular?lang=vi&limit=24
GET /api/discovery/top-rated?lang=vi
GET /api/discovery/latest?lang=vi
GET /api/discovery/genres
GET /api/discovery/genre/action?lang=vi
GET /api/discovery/trending?period=7d&lang=vi
GET /api/discovery/recommended?lang=vi
GET /api/discovery/for-you?lang=vi
```

Validate query params, allowlist sort/period/language, bounded limit, pagination ổn định, error contract chuẩn. Home trả từng section độc lập để một nguồn lỗi không làm hỏng toàn bộ trang. For You cần authorization và cache riêng theo user; không cache chung dữ liệu cá nhân.

## 7. Ranking Engine

### Phase 1 — Popular và Top Rated

Popular dùng followedCount; Top Rated ưu tiên rating nguồn đã hiệu chỉnh nếu có. Dùng tie-break theo sourceId hoặc khóa ổn định. Không gọi Popular là Trending.

### Phase 3 — Trending thực sự

Đề xuất trọng số ban đầu, có thể điều chỉnh qua config:

```text
score = 0.35 * recentReadsNorm
      + 0.25 * newFollowsNorm
      + 0.20 * bayesianRatingNorm
      + 0.15 * chapterRecencyNorm
      + 0.05 * engagementNorm
```

- Chuẩn hóa tất cả tín hiệu về 0–100; ưu tiên log scaling hoặc percentile cho count, có cap chống outlier. Rating 0–10 chuyển về 0–100. Recency dùng decay theo tuổi chapter.
- Tính riêng 24h, 7d, 30d theo UTC, không dùng tổng lượt đọc all-time thay thế.
- Event đề xuất: `qualified_read`, `follow_added`, `follow_removed`, `chapter_completed`, `comment_created` (nếu có). Định nghĩa qualified_read và dedupe theo session/user + chapter + time bucket; chống spam/bot, không đếm reload liên tục; hạn chế thu thập dữ liệu cá nhân.
- Nếu chưa có tracking hoặc sample quá ít, ẩn Trending hoặc ghi rõ fallback Popular; không giả lập số liệu production.
- Chỉ sử dụng engagement nếu thực sự có dữ liệu; nếu thiếu tín hiệu, tái chuẩn hóa trọng số theo quy tắc được test và ghi lại phiên bản thuật toán.
- Kiểm thử deterministic, tie-break, time window, empty data, outliers và duplicate events.

### Phase 4 — Recommendation

Cold start: Popular/Top Rated theo ngôn ngữ và genre. Khi đủ dữ liệu: kết hợp tag affinity, lịch sử đọc, thư viện, trạng thái đọc và diversity; loại truyện đã ẩn hoặc không phù hợp content filter. Cho phép tắt personalization; không leak lịch sử giữa user.

## 8. Cache và reliability

TTL đề xuất (không phải chính sách MangaDex đã xác minh):

| Dữ liệu | TTL |
|---|---|
| Latest Updates | 5 phút |
| Trending 24h | 15 phút |
| Trending 7d/30d | 30 phút |
| Popular / Genre results | 1 giờ |
| Top Rated | 3 giờ |
| Metadata | 6 giờ |
| Genre tags | 24 giờ |

Cache key gồm source, version, section, language, content policy, sort, filters, page. Dùng cơ chế cache hiện có; chống cache stampede bằng single-flight nếu phù hợp. Stale-if-error có giới hạn và timestamp; không phục vụ dữ liệu đã bị thu hồi/không còn được phép truy cập. Kiểm tra khả năng cache trong môi trường serverless, không mặc định in-memory cache chia sẻ giữa instances. Log cache hit/miss, latency, upstream status, error rate mà không chứa secrets.

## 9. UI/UX và SEO

Giữ nguyên design tokens, navigation, branding InkRail. Audit UI hiện tại trước khi thay đổi. Thứ tự homepage đề xuất: Featured (nếu có editorial config) → type tabs (All/Manga/Manhwa/Manhua) → Trending (chỉ khi đủ data) hoặc Popular → Latest Updates → Top Rated → Explore Genres → For You (nếu phù hợp).

- Manga card thống nhất cover ratio, title clamp, chapter, rating thật, trạng thái, ngôn ngữ; tránh badge dư thừa.
- Ranking list hiển thị rank, kỳ thời gian, nguồn xếp hạng; chuyển Today/Week/Month thực sự đổi dữ liệu.
- Genre page có filter, sort, pagination/load more; giữ filter trong URL và hỗ trợ back/forward.
- Loading skeleton đúng kích thước, empty state, retry, cover fallback; tránh layout shift và scroll jump.
- Responsive mobile/tablet/desktop; keyboard focus, accessible labels, touch targets; không horizontal overflow ngoài carousel có chủ đích.
- Route đề xuất: `/genres/[slug]`, `/rankings/[period]`, `/manga`, `/manhwa`, `/manhua`, `/completed`, `/latest`, `/popular`, `/top-rated`. Không xung đột routes hiện tại; dùng redirect/canonical nếu thay đổi URL.
- SSR/ISR nếu phù hợp framework và deployment; metadata title/description theo genre/lang, canonical, hreflang nếu có locale routes; sitemap chỉ gồm trang hợp lệ, không index mọi tổ hợp filter hoặc trang lỗi.

## 10. Roadmap và acceptance gates

### P0 / Phase 1 — Catalog Discovery MVP
- [ ] Audit repo và ghi file/path thực tế, architecture gaps.
- [ ] Verify MangaDex API contract, rate limits và quyền sử dụng.
- [ ] Normalize adapter, tags, genre filters, Popular, Top Rated, Latest Updates.
- [ ] Tích hợp vào homepage hiện tại, loading/empty/error states, pagination.
- [ ] Unit/integration tests, lint, typecheck, build, browser smoke test.

Gate: dữ liệu thật, không hardcode ranking, lọc đúng ngôn ngữ, không N+1 rõ ràng, section lỗi không phá toàn trang.

### P1 / Phase 2 — Performance, SEO và Rankings
- [ ] Cache keys/TTL, retry/backoff, stale handling, observability.
- [ ] Genre pages, ranking pages, type/status filters và SEO.
- [ ] E2E desktop/tablet/mobile, keyboard và navigation.

Gate: cache isolation đúng, không lỗi hydration/console nghiêm trọng, route SEO hợp lệ, benchmark trước/sau với cùng điều kiện; báo số liệu thật thay vì tự đặt kết quả.

### P2 / Phase 3 — Activity và Trending
- [ ] Xác định event schema, retention, privacy, anti-abuse; migration additive nếu cần.
- [ ] Aggregate theo time window, tính score, cache versioned ranking.
- [ ] UI chuyển period, fallback cold start, test duplicate/outlier/time boundary.

Gate: ranking deterministic từ fixtures, period cho dữ liệu đúng, không giả trending khi thiếu data.

### P3 / Phase 4 — For You
- [ ] Preference/history integration và cold start.
- [ ] Diversity, content filter, opt-out và cache per-user.
- [ ] Test authorization và không leak dữ liệu.

Gate: recommendation giải thích được ở mức logic, không thay đổi quyền truy cập truyện, fallback hoạt động.

## 11. Test matrix bắt buộc

| Test | Kỳ vọng |
|---|---|
| Popular vs Top Rated | Có sort riêng và label đúng |
| Genre + VI/EN | Chỉ hiển thị kết quả phù hợp filter; URL khôi phục state |
| Latest chapter | Không lấy timestamp chapter ngôn ngữ khác làm mới nhất |
| Missing cover/rating | Fallback, không crash, không giả số |
| API 429/5xx/timeout | Backoff đúng; stale/partial/error state |
| Pagination/dedupe | Không trùng, không bỏ dữ liệu do grouping |
| Cache language/user | Không lẫn locale, content policy hoặc user |
| Responsive 375/768/1440px | Không overflow ngoài vùng chủ đích; CTA/filter sử dụng được |
| Keyboard/back-forward | Focus rõ, điều hướng/filter hoạt động |
| Trending events | Dedupe, đúng window, fallback khi thiếu data |
| Security | Input validation, authorization, không lộ secrets |

Dùng test runner hiện có; ưu tiên Playwright nếu repo hỗ trợ. Fixture/mock cho test deterministic, thêm smoke test upstream có giới hạn nếu được phép. Screenshot desktop/mobile trước/sau; không tuyên bố visual parity nếu chưa có baseline được duyệt. Ghi rõ test nào PASS/FAIL/NOT RUN.

## 12. Prompt giao việc cho Codex

```text
Act as a senior full-stack engineer and UI/UX engineer for InkRail.
Read InkRail-Discovery-Engine.md as the implementation specification.
Inspect the actual repository, branch, existing architecture, design system,
source adapters, database, caching, API contracts, and test commands first.
Verify current MangaDex API documentation and public reference evidence.
If relevant browser/MCP/skills are available, use them to inspect existing UI
and reference pages; report limitations instead of inventing evidence.

Produce a concise audit with actual file paths, implementation plan and risks.
Then implement P0/Phase 1 in small reviewable changes, preserving existing
behavior and branding. Do not implement speculative infrastructure or later
phases unless requested. Reuse existing services and components.
Use real authorized source data; never fabricate ratings or rankings.
Run available lint, typecheck, unit/integration tests, build and browser E2E.
Fix regressions within scope. Report commands, results, changed files,
screenshots if available, API verification, remaining blockers and next steps.
Do not merge or deploy without explicit authorization.
```

## 13. Deliverables yêu cầu Codex trả về

1. Repository audit (branch/commit, file paths, gaps, constraints).
2. Implementation plan + checklist cập nhật theo phase.
3. Code diff và test files, migration/config nếu thực sự cần.
4. Evidence: API contract links, sanitized response samples, screenshots, test output.
5. Summary: changed files, decisions/trade-offs, PASS/FAIL/NOT RUN, unresolved risks.
6. Đề xuất phase kế tiếp; không đánh dấu hoàn tất các phase chưa thực thi.

**Definition of Done:** scope phase hoàn thành, acceptance gates có bằng chứng, không regression đã biết chưa được ghi nhận, không dữ liệu giả trong production, không vi phạm quyền nội dung, không merge/deploy ngoài phạm vi được cấp phép.
