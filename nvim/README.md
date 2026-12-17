# Neovim

NixOS 的 `modules/nvim/default.nix` 通过 Home Manager 安装 Neovim、blink.cmp、mini.pick、解析器、clangd、LuaLS、fd、rg 和 JDK。`~/.config/nvim` 指向本目录。初次安装或更新依赖后应用 Home Manager 配置，再打开 Neovim。无需 Mason 或 `:TSInstall`。

## 快捷键

| 按键 | 功能 |
| --- | --- |
| `Space ff` / `Space fd` | 模糊搜索文件 / 目录，回车打开 |
| `Space fg` | 实时搜索项目内容（rg 正则） |
| `Space e` | 浏览当前文件所在目录，`-` 返回上层 |
| `Space fb` / `Space fr` | 选择缓冲区 / 恢复上次搜索 |
| `Ctrl-Space` | 插入模式手动触发补全；`Ctrl-n` / `Ctrl-p` 选候选，回车确认 |
| `gd` / `Ctrl-o` | 跳到定义 / 返回；多个结果用 `:copen` 查看 |
| `gi` / `grr` / `K` | 实现 / 引用 / 悬浮文档（取决于服务器支持） |
| `Space d` / `[d` / `]d` | 当前诊断 / 上一条 / 下一条 |

搜索以最近的 Gradle 或 Git 根目录为准，找不到时用当前工作目录。文件和目录搜索包含隐藏项，排除 `.git`，遵循忽略规则。Tree-sitter 高亮覆盖 C、C++、Lua、Kotlin、Java、XML 和 Nix。

## Android

使用 [JIAnnLee22/android-lsp](https://github.com/JIAnnLee22/android-lsp)。上游目前从源码构建，首次安装或更新后运行：

```sh
# 仅首次需要克隆；已有仓库则跳过这一步
git clone https://github.com/JIAnnLee22/android-lsp ~/Project/lsp/android
cd ~/Project/lsp/android
./gradlew :server:installDist
nvim samples/android/app/src/main/res/layout/activity_main.xml
```

等客户端连接后，在 `@string/welcome` 上按 `gd` 查看 debug 和中文两处声明。启动程序依次查找 `ANDROID_LSP_BIN`、PATH 中的 `android-lsp`、上述仓库的 `server/build/install/android-lsp/bin/android-lsp`。

仅为带 `src/main/AndroidManifest.xml` 的 Gradle 模块中的 `.kt` 和 `.xml` 启动。标准 `app` 模块使用工程根，其余使用模块根。默认 `debug` 静态模式不执行工程 Gradle，不导入 SDK 或外部依赖。从模块构建文件读取字面量 `namespace`，动态配置可用 `ANDROID_LSP_NAMESPACE` 指定。

**仅对已审查的工程**，可在工程根执行 `ANDROID_LSP_TRUSTED_ROOT="$(pwd -P)" nvim .`，允许该根目录执行 Gradle 导入。需安装对应 SDK，设置 `ANDROID_HOME`。要永久信任，在 `:echo stdpath('state')` 对应目录的 `android-lsp-trusted-roots` 文件中添加 `pwd -P` 输出的绝对路径，每行一个，仅精确匹配；删除该行并重启即可撤销。环境变量优先，`ANDROID_LSP_TRUSTED_ROOT='' nvim .` 强制静态模式。信任目录意味着其中的 Gradle 脚本将以当前用户身份执行。当前上游仍为单模块原型，不提供通用 Java 语义分析。

## C/C++ 和 Lua

- clangd：在项目开发环境中启动，建议通过 `cmake -S . -B build -DCMAKE_EXPORT_COMPILE_COMMANDS=ON` 生成编译数据库。找不到依赖头文件时先核对编译参数；NDK 项目应使用目标 ABI 的数据库。
- LuaLS：仅编辑此 Neovim 配置时自动加载 LuaJIT 和 Neovim 运行库。其他项目使用各自的 `.luarc.json` 或 `.luarc.jsonc`。
- `:checkhealth vim.lsp` 查看客户端、工作区和可执行文件；`:InspectTree` 查看语法树。
