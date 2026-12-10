# NoSQL Injection Lab — MongoDB Atlas + Render + GitHub Pages

Bu layihə təqdimat zamanı NoSQL Injection-in zəif login-də necə işlədiyini və tip yoxlaması + bcrypt ilə necə bloklandığını göstərən tədris laboratoriyasıdır.

## Arxitektura

- **GitHub Pages:** `client/` qovluğundakı ağ-qırmızı interfeys.
- **Render:** `server/` qovluğundakı Node.js / Express API.
- **MongoDB Atlas:** ayrıca `nosql_injection_lab` bazası və yalnız `lab_accounts` kolleksiyası.

Zəif endpoint yalnız saxta demo hesablarını yoxlayır. Heç bir real istifadəçi məlumatı saxlamayın. `demoPassword` sahəsi qəsdən yalnız bu laboratoriyanın zəif nümunəsində açıq saxlanılır; real sistemlərdə parol heç vaxt açıq mətn kimi saxlanmamalıdır.

## 1. MongoDB Atlas bazasını yaratmaq

1. MongoDB Atlas-da pulsuz cluster yaradın.
2. **Database Access** bölməsində ayrıca database user yaradın. Ona yalnız `nosql_injection_lab` bazasına `readWrite` icazəsi verin. Atlas admin hesabından istifadə etməyin.
3. **Network Access** bölməsində Render servisinin çıxış IP-lərinə (Render dashboard-da servis məlumatlarında göstərilən outbound IP aralıqlarına) icazə verin. Yalnız konkret IP-ləri əlavə etmək daha təhlükəsizdir. Əgər müvəqqəti laboratoriya quruluşunda `0.0.0.0/0` istifadə etməyə məcbur qalsanız, bilin ki, bu, Atlas-a internetdəki istənilən IP-dən bağlantı cəhdi etməyə imkan verir. Bu halda ayrıca, uzun və təsadüfi parollu DB istifadəçisi yaradın, ona yalnız `nosql_injection_lab` bazasına `readWrite` verin və təqdimatdan sonra geniş IP icazəsini silin. Atlas `0.0.0.0/0` üçün açıq təhlükəsizlik xəbərdarlığı göstərir.
4. **Connect → Drivers** bölməsindən Node.js connection string-i götürün.
5. URI-də `<password>` hissəsini database user parolu ilə əvəz edin. Məsələn:

   `mongodb+srv://LAB_USER:URL_ENCODED_PASSWORD@cluster0.example.mongodb.net/?retryWrites=true&w=majority`

   Parolda `@`, `#`, `/`, `:` kimi xüsusi simvollar varsa, URL-encode edilməlidir.

Backend ilk dəfə başladıqda `nosql_injection_lab` bazasını və `lab_accounts` kolleksiyasını özü yaradacaq, iki demo hesabını əlavə edəcək.

## 2. GitHub-a yükləmək

1. Bu arxivin içindəkiləri yeni GitHub repository-yə yükləyin.
2. Repository-nin əsas branch-i `main` olmalıdır. Başqa addadırsa `.github/workflows/pages.yml` faylında `branches: [main]` hissəsini dəyişin.
3. `client/config.js` faylını açın. Hələlik URL-i dəyişməyə ehtiyac yoxdur; Render backend yaradıldıqdan sonra ora qayıdın.
4. GitHub repository-də **Settings → Pages → Build and deployment → Source** bölməsində **GitHub Actions** seçin.
5. `main` branch-ə push etdikdə workflow `client/` qovluğunu avtomatik GitHub Pages-də yayımlayacaq.

GitHub Pages ünvanı adətən belə olur:

`https://GITHUB_USERNAME.github.io/REPOSITORY_NAME/`

## 3. Render backend-i yayımlamaq

1. Render hesabında **New → Blueprint** seçin və GitHub repository-ni qoşun. Layihənin kökündəki `render.yaml` faylını tapacaq.
2. `MONGODB_URI` üçün Atlas connection string daxil edin.
3. `FRONTEND_ORIGIN` üçün GitHub Pages-in origin hissəsini yazın — repository path olmadan. Məsələn:

   `https://GITHUB_USERNAME.github.io`

4. Deploy edin. Render servisi `server/` qovluğunu işlədəcək.
5. Deploy tamamlandıqdan sonra Render servis URL-ni götürün. Məsələn:

   `https://nosql-injection-lab-api.onrender.com`

6. GitHub repo-da `client/config.js` faylını açın və dəyəri dəyişin:

   `window.NOSQL_LAB_API = 'https://SIZIN-RENDER-URL.onrender.com';`

7. Commit/push edin. GitHub Actions saytı yenidən yayımlayacaq.

## 4. Praktikanı yoxlamaq

Səhifəni açanda yuxarıda **Backend aktivdir · MongoDB Atlas qoşulub** yazılmalıdır.

Demo hesabları:

| İstifadəçi adı | Parol |
|---|---|
| `admin` | `AdminLab2026!` |
| `student` | `StudentLab2026!` |

Saytda bu ardıcıllıqla göstərin:

1. **Zəif login → Normal giriş sınağı:** admin hesabı ilə HTTP 200 alınır.
2. **Zəif login → NoSQL Injection et:** `{"username":{"$ne":null},"password":{"$ne":null}}` sorğusu göndərilir. Operator obyektləri string kimi yoxlanmadığı üçün MongoDB query şərtini dəyişir və demo girişini yan keçir. Cavabda yalnız demo istifadəçi adı göstərilir.
3. **Təhlükəsiz login → Normal giriş sınağı:** eyni demo hesabı bcrypt yoxlamasından keçir və HTTP 200 alınır.
4. **Təhlükəsiz login → Eyni hücumu yoxla:** Zod schema `username` və `password` dəyərlərinin string olmasını tələb edir. Operator obyektləri HTTP 400 ilə rədd edilir.

## 5. Lokal işə salmaq (istəyə bağlı)

`server/` qovluğunda:

```bash
npm install
cp .env.example .env
# .env daxilində MONGODB_URI və FRONTEND_ORIGIN dəyərlərini yazın
npm start
```

Lokal frontend üçün `client/config.js` daxilində:

```js
window.NOSQL_LAB_API = 'http://localhost:3000';
```

`FRONTEND_ORIGIN`-ə `http://localhost:5500` və ya istifadə etdiyiniz lokal frontend origin-ini əlavə edin. API `http://localhost:3000` ünvanında işləyəcək.

## API endpoint-ləri

- `GET /api/health` — API və MongoDB bağlantısını yoxlayır.
- `POST /api/lab/vulnerable-login` — qəsdən zəif login demonstrasiyası.
- `POST /api/lab/secure-login` — təhlükəsiz login demonstrasiyası.

## Təhlükəsizlik qeydləri

- Bu layihə istehsalat sistemi deyil; yalnız dərs laboratoriyasıdır.
- Zəif endpoint internetdə nümayiş üçün açıqdır, lakin yalnız saxta `lab_accounts` kolleksiyasına çıxışı var və parol/hash qaytarmır.
- Atlas üçün ayrıca, məhdud səlahiyyətli DB istifadəçisi yaradın. Atlas admin hesabının URI-sini Render-ə yerləşdirməyin.
- `MONGODB_URI` yalnız Render Environment Variables bölməsində saxlanmalıdır. Onu GitHub-a commit etməyin.
- Sayta real parollar və şəxsi məlumatlar daxil etməyin.
- Təqdimatdan sonra Render servisini dayandırın/silin və ya DB istifadəçisinin parolunu dəyişin.
