vim.g.mapleader = ' '
vim.opt.number = true
vim.opt.signcolumn = 'yes'
vim.opt.ignorecase = true
vim.opt.smartcase = true
vim.opt.undofile = true
vim.opt.splitbelow = true
vim.opt.splitright = true
vim.opt.expandtab = true
vim.opt.shiftwidth = 4
vim.opt.softtabstop = -1
vim.diagnostic.config({ severity_sort = true, float = { border = 'rounded' } })

vim.api.nvim_create_autocmd('FileType', {
    pattern = { 'c', 'cpp', 'lua', 'kotlin', 'java', 'xml', 'nix' },
    callback = function(event)
        vim.treesitter.start(event.buf)
    end,
})

local cmp = require('blink.cmp')
cmp.setup({
    keymap = { preset = 'enter' },
    completion = {
        list = { selection = { preselect = false, auto_insert = false } },
        documentation = { auto_show = true },
    },
    sources = { default = { 'lsp', 'path', 'snippets', 'buffer' } },
    fuzzy = { implementation = 'rust' },
})
vim.lsp.config('*', { capabilities = cmp.get_lsp_capabilities() })
vim.api.nvim_create_autocmd('LspAttach', {
    callback = function(event)
        local client = vim.lsp.get_client_by_id(event.data.client_id)
        local function map(key, method, action, desc)
            if client:supports_method('textDocument/' .. method, event.buf) then
                vim.keymap.set('n', key, action, { buffer = event.buf, desc = desc })
            end
        end
        map('gd', 'definition', vim.lsp.buf.definition, '跳转到定义')
        map('gi', 'implementation', vim.lsp.buf.implementation, '跳转到实现')
        map('grr', 'references', vim.lsp.buf.references, '查找引用')
        map('K', 'hover', vim.lsp.buf.hover, '悬浮文档')
    end,
})
vim.lsp.enable({ 'android_lsp', 'clangd', 'lua_ls' })
vim.keymap.set('n', '<leader>d', vim.diagnostic.open_float, { desc = '查看诊断' })

local pick = require('mini.pick')
pick.setup()
local function project_root()
    return vim.fs.root(0, { 'settings.gradle.kts', 'settings.gradle', '.git' }) or vim.fn.getcwd()
end
local function find_paths(kind, name)
    pick.builtin.cli({
        command = { 'fd', '--type', kind, '--hidden', '--exclude', '.git', '--color', 'never' },
    }, { source = { name = name, cwd = project_root() } })
end
vim.keymap.set('n', '<leader>ff', function() find_paths('f', '文件') end, { desc = '模糊搜索文件' })
vim.keymap.set('n', '<leader>fd', function() find_paths('d', '目录') end, { desc = '模糊搜索目录' })
vim.keymap.set('n', '<leader>e', '<cmd>Explore<cr>', { desc = '浏览当前文件所在目录' })
vim.keymap.set('n', '<leader>fg', function()
    pick.builtin.grep_live({ tool = 'rg' }, { source = { cwd = project_root() } })
end, { desc = '实时搜索项目内容' })
vim.keymap.set('n', '<leader>fb', pick.builtin.buffers, { desc = '选择缓冲区' })
vim.keymap.set('n', '<leader>fr', pick.builtin.resume, { desc = '恢复上次搜索' })
