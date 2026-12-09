# 小鹤音形词库（Fcitx5）

`flypy.dict` 来自[小鹤音形官网](https://flypy.cc/download/)永硕网盘「第三方平台挂接——音形码」中的 `小鹤音形“鼠须管”for macOS.zip`。包内 `flypy.schema.yaml` 标记版本为 **10.26.12**（[2026-12-04 更新日志](https://flypy.cc/win_record.html)）。

原包 SHA-256：`9e9f9e98e2229cdb1e3c124ce9eca32ca12f0ecf7bf4b6348c9a95aa4d6e8b9e`。

用 `rime_table_decompiler` 导出主码表，依次合并置顶、主表、辅助、用户和全码字词库，同一码保留各表候选顺序（辅助词条按权重降序），去除空词条及重复词条。辅助表仍有 `;m` 加字母的实验性二级快符，按 10.26.12 更新日志移除；一级快符保留。最后用 `libime_tabledict` 编译，保留 8 码长度以支持 `ok` 拼字。
