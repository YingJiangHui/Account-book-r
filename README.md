# 账簿

轻量本地记账应用：**数据存在浏览器本地，可离线使用**，支持多账本分账管理。

🌐 在线访问：[https://money.makkapakka.cn](https://money.makkapakka.cn)

生产构建须注入 `REACT_APP_LOGTO_*` 与 `REACT_APP_API_BASE_URL`，模板见 `.env.production.example`。

登录与云同步说明见 [docs/auth/AUTH.md](docs/auth/AUTH.md)、[docs/sync/SYNC.md](docs/sync/SYNC.md)。

## 功能简介

- **PWA 可安装 / 离线**：生产构建会注册 Service Worker，缓存应用壳；账目存 IndexedDB，首次打开后断网仍可查看与记账
- **本地离线记账**：记录保存在本机（IndexedDB），无账号登录，断网也能记一笔
- **多账本**：可建多个账本（旅行、日常、项目等），独立主题色，支持归档与删除
- **收支明细**：按日汇总查看，支持备注、分类标签（主标签 / 子标签）
- **凭证图片**：单笔记账最多附带 2 张凭证，本地压缩存储，支持预览与备份导出
- **统计图表**：按时间、标签维度查看支出构成
- **备份恢复**：一键导出 / 导入 zip，换机或清缓存前可先备份

> 说明：数据仅保存在当前浏览器。清除站点数据会丢失账目，重要数据请定期在「我的」里备份。云同步、登录与 AI 记账需要网络；离线时本地读写照常，同步会提示稍后再试。底部四个主 Tab 采用保活（不卸载），切走再回来会保持滚动位置与页内状态。

## 本地开发

```bash
yarn
yarn start
```

浏览器打开 [http://localhost:3000](http://localhost:3000)。

```bash
yarn build   # 生产构建到 build/
yarn test    # 测试
```

Node 版本建议：`>=18.20.0 <20.20.0`（见 `package.json` engines）。
