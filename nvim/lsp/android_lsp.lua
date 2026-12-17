-- https://github.com/JIAnnLee22/android-lsp (Gradle :server:installDist)
local cmd = vim.env.ANDROID_LSP_BIN or 'android-lsp'
if cmd == 'android-lsp' and vim.fn.executable(cmd) == 0 then
    cmd = vim.fn.expand('~/Project/lsp/android/server/build/install/android-lsp/bin/android-lsp')
end

-- Gradle executes project code. Trust only exact, local paths outside the checkout.
local function trusted(root)
    local path = vim.uv.fs_realpath(root)
    if not path then return false end
    if vim.env.ANDROID_LSP_TRUSTED_ROOT ~= nil then
        return vim.env.ANDROID_LSP_TRUSTED_ROOT == path
    end
    local list = vim.fn.stdpath('state') .. '/android-lsp-trusted-roots'
    local ok, roots = pcall(vim.fn.readfile, list)
    return ok and vim.tbl_contains(roots, path)
end

-- Static mode needs the namespace for R.string, but must not evaluate Gradle.
local function namespace(module)
    for _, name in ipairs({ 'build.gradle.kts', 'build.gradle' }) do
        local path = module .. '/' .. name
        if vim.fn.filereadable(path) == 1 then
            for _, line in ipairs(vim.fn.readfile(path, '', 300)) do
                local value = line:match([=[^%s*namespace%s*=?%s*["']([%w_.]+)["']]=])
                if value then return value end
            end
        end
    end
end

return {
    cmd = { cmd },
    filetypes = { 'kotlin', 'xml' },
    root_dir = function(buf, on_dir)
        local file = vim.api.nvim_buf_get_name(buf)
        if not (file:match('%.kt$') or file:match('%.xml$')) then return end
        local module = vim.fs.root(buf, { 'build.gradle.kts', 'build.gradle' })
        if not module or not vim.uv.fs_stat(module .. '/src/main/AndroidManifest.xml') then return end
        if vim.fn.executable(cmd) == 0 then
            vim.notify_once('找不到 android-lsp，请在服务仓库运行 ./gradlew :server:installDist', vim.log.levels.WARN)
            return
        end
        local project = vim.fs.root(module, { 'settings.gradle.kts', 'settings.gradle' })
        on_dir(project and module == project .. '/app' and project or module)
    end,
    before_init = function(params, config)
        local root = config.root_dir
        local module = vim.uv.fs_stat(root .. '/src') and root or root .. '/app'
        params.initializationOptions = {
            trusted = trusted(root),
            namespace = vim.env.ANDROID_LSP_NAMESPACE or namespace(module),
            variant = 'debug',
        }
    end,
}
