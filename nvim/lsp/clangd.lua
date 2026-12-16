return {
    cmd = { 'clangd', '--background-index', '--clang-tidy', '--header-insertion=never' },
    filetypes = { 'c', 'cpp', 'objc', 'objcpp', 'cuda' },
    root_markers = { { '.clangd', 'compile_commands.json', 'compile_flags.txt' }, '.git' },
}
