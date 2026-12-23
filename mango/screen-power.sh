#!/bin/bash
# 休眠/唤醒所有显示器，通过 only_sleep 路径保留显示器布局和窗口。
# 不用 wlopm：droidloom-wayland 会长期占用 wlr-output-power-management，
# 使 wlopm 的 set_mode 失败；Mango IPC 不依赖该协议，锁屏时也同样有效。
set -euo pipefail

case "${1:-}" in
  off) action=sleep_monitor ;;
  on) action=wakeup_monitor ;;
  *)
    echo "usage: $0 off|on" >&2
    exit 2
    ;;
esac

mmsg get all-monitors |
  grep -o '"name":"[^"]*"' |
  cut -d'"' -f4 |
  while IFS= read -r name; do
    mmsg dispatch "$action,$name" >/dev/null
  done
