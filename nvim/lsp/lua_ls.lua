return {
    cmd = { 'lua-language-server' },
    filetypes = { 'lua' },
    root_markers = { { '.luarc.json', '.luarc.jsonc' }, 'init.lua', '.git' },
    on_init = function(client)
        local root = client.root_dir
        if not root or vim.uv.fs_stat(root .. '/.luarc.json') or vim.uv.fs_stat(root .. '/.luarc.jsonc') then
            return
        end
        if vim.uv.fs_realpath(root) == vim.uv.fs_realpath(vim.fn.stdpath('config')) then
            client.settings.Lua = {
                runtime = { version = 'LuaJIT' },
                workspace = { checkThirdParty = false, library = { vim.env.VIMRUNTIME } },
            }
        end
    end,
}
