# StegoSend

[![CI](https://github.com/noaul/iknow/actions/workflows/ci.yml/badge.svg)](https://github.com/noaul/iknow/actions/workflows/ci.yml)

StegoSend 是一个自部署的图片隐写 Web 工具。它在浏览器本地把文本或单个文件加密后嵌入图片，并从生成的 PNG 中恢复内容。

图片、口令和秘密内容都不会离开浏览器。服务端只是一个静态文件容器，没有账户、数据库、上传接口、遥测和外部 CDN。

## 目录

- [功能](#功能)
- [快速开始](#快速开始)
- [HTTPS 反向代理](#https-反向代理)
- [使用限制](#使用限制)
- [使用须知](#使用须知)
- [工作原理](#工作原理)
- [浏览器兼容性](#浏览器兼容性)
- [本地开发](#本地开发)
- [升级与备份](#升级与备份)
- [安全与许可](#安全与许可)

## 功能

- 文本或单文件载荷
- PNG、JPEG、WebP 载体，统一输出无损 PNG
- AES-256-GCM 认证加密，公开协议头参与认证
- PBKDF2-HMAC-SHA-256，600,000 次迭代
- RGB 通道 1-bit LSB 隐写，密文按密钥化槽位顺序分散
- 加密与像素循环在 Web Worker 中执行，可随时取消
- 中文响应式界面，支持键盘操作和读屏器
- 非 root、只读 Docker 容器，附带严格安全响应头

## 快速开始

```bash
git clone https://github.com/noaul/iknow.git
cd iknow
docker compose up -d --build
```

打开 [http://localhost:8080](http://localhost:8080)。

如果 8080 已被占用：

```bash
PORT=18080 docker compose up -d --build
```

PowerShell：

```powershell
$env:PORT = '18080'
docker compose up -d --build
```

检查状态：

```bash
docker compose ps
```

```bash
curl http://localhost:8080/healthz
```

停止服务：

```bash
docker compose down
```

## HTTPS 反向代理

生产环境应通过 HTTPS 提供页面。以下为宿主机 Nginx 示例：

```nginx
server {
    listen 443 ssl http2;
    server_name stego.example.com;

    ssl_certificate /etc/letsencrypt/live/stego.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/stego.example.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

容器已返回 CSP、`nosniff`、`frame-ancestors 'none'`、严格 referrer policy 和 permissions policy。反向代理不应删除这些响应头。

## 使用限制

| 项目 | 限制 |
| --- | --- |
| 载体图片（藏入） | PNG、JPEG 或 WebP，最大 30 MiB |
| 含密图片（提取） | 仅限 PNG |
| 图片尺寸 | 最大 25,000,000 像素 |
| 动画图片 | 不支持动画 PNG 与动画 WebP |
| 秘密内容 | 文本或单个文件，最大 5 MiB |
| 文件名 | UTF-8 编码后最大 255 字节 |
| MIME 类型 | UTF-8 编码后最大 127 字节 |
| 新建口令 | NFC 规范化后 12 至 1,024 个 UTF-8 字节 |
| 输出 | 静态 PNG |

实际可嵌入的字节数还受载体分辨率限制。界面会实时显示容量预算，内容超出时会给出提示并禁用生成按钮。

## 使用须知

必须发送下载得到的原始 PNG。社交平台、图片优化服务、截图、缩放、裁剪、滤镜和格式转换都会破坏隐藏内容。

LSB 隐写只能避免肉眼直接看到内容，统计分析仍可能判断图片经过修改。它不是匿名通信协议，也不能替代经过审计的端到端加密通信工具。

口令无法找回。错误口令与被破坏的密文统一返回认证失败，应用不会输出部分明文。

## 工作原理

1. 载荷被序列化，并在 gzip 确实节省空间时压缩。
2. 每次生成随机 16 字节盐和 12 字节 AES-GCM IV。
3. PBKDF2 派生 512 位材料，前 256 位用于加密，后 256 位用于布局。
4. AES-256-GCM 加密载荷，42 字节公开头作为附加认证数据。
5. 公开头写入连续的 RGB 最低位。
6. 密文通过布局密钥派生的互质步长，分散写入其余 RGB 最低位。
7. Alpha 通道和 RGB 高 7 位保持不变。

公开头布局（共 42 字节）：

| 偏移 | 长度 | 字段 |
| --- | --- | --- |
| 0 | 4 | magic `STG2` |
| 4 | 1 | 协议版本 |
| 5 | 1 | 标志位（bit 0 表示已压缩） |
| 6 | 4 | PBKDF2 迭代次数 |
| 10 | 16 | 盐 |
| 26 | 12 | AES-GCM IV |
| 38 | 4 | 密文长度 |

公开头本身不加密，因此第三方可以识别出图片由 StegoSend 生成；它保护的是内容，而不是「存在性」。当前协议版本为 `1`。

## 浏览器兼容性

持续测试 Chromium、Firefox 和 WebKit，并额外验证移动端布局。

浏览器缺少 Worker `OffscreenCanvas` 时，Canvas 像素输入与 PNG 输出会回退到主线程；加密和 LSB 像素循环仍在 Worker 内执行。

## 本地开发

要求 Node.js 22 或更高版本。

```bash
npm ci
```

```bash
npm run dev
```

质量门禁：

```bash
npm run lint
```

```bash
npm run typecheck
```

```bash
npm test -- --run
```

```bash
npm run build
```

端到端测试首次运行前需要安装浏览器：

```bash
npx playwright install --with-deps chromium firefox webkit
```

```bash
npm run e2e
```

GitHub Actions 在每次 push 和 pull request 上运行同一组门禁，并额外构建 Docker 镜像、检查 `/healthz` 与安全响应头。

## 升级与备份

```bash
git pull --ff-only
```

```bash
docker compose up -d --build
```

StegoSend 不保存业务数据，因此没有数据库或上传目录需要备份。只需保存自己的 Compose 环境配置、反向代理配置和 TLS 证书。

## 安全与许可

安全边界和漏洞报告方式见 [SECURITY.md](SECURITY.md)。

[MIT](LICENSE)
