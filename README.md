# 小小菠萝蜜 · R39

菠萝蜜敲键盘，小小按鼠标。两只桌宠会在空闲时互相逗弄，也可以分别换装、设置互动和定时提醒。

## 使用

Windows x64。升级前先从托盘退出旧版。安装后从开始菜单启动，右键进入设置中心。首次启动默认开启开机自启，可在系统设置中关闭。卸载保留本地 settings.json。

程序在本地读取键鼠状态、光标及前台窗口信息，用来驱动动画和全屏避让。个人设置和提醒不随源码提交。

## 从源码打包

Windows x64 安装 Node.js 22、.NET Framework 4.x 和 NSIS 3，使用 PowerShell 在项目目录运行 `./build.ps1`。首次构建需要联网下载 Electron 39.0.0 和画布测试依赖。如未安装 NSIS，脚本会尝试使用 Chocolatey 安装。

脚本运行菜单与互动测试，编译 Input.cs 和 Launcher.cs，最后由 installer.nsi 生成离线安装包。构建使用新的启动器和安装脚本，不依赖旧版 EXE。生成的安装包未经代码签名。

## 文件

- main.js 管理窗口、托盘、设置中心和提醒
- cats.html 绘制猫咪、换装和互动动画
- preload.js 连接主进程与画布
- Input.cs 读取 Windows 输入状态
- menu-test.cjs 和 test.cjs 提供回归测试

R39 调整了海盐小鱼、獭师傅围巾和乌萨奇衣身颜色。上游 KuroCat 许可见 LICENSE-KuroCat.txt。角色及相关形象归各自权利人所有。
