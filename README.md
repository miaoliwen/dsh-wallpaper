# dsh-wallpaper

DSH (DeepSeek Harness) 壁纸插件：把一张本地图片注入为 Web 界面背景，右下角提供 **开/关** 与 **透明度滑杆**，设置保存在 localStorage，重启后自动生效。

- 纯 Host 插件，无需客户端打包，安装后重启 Web Profile 即生效
- 图片/样式/脚本由 `webServer` 注册路由注入，不占用模型上下文
- 默认内置壁纸（周也素材图），也可配置任意本地图片

## 安装

```sh
dsh plugin --profile web add github:miaoliwen/dsh-wallpaper
```

安装后重启正在运行的 Web Profile 并刷新页面。

## 配置壁纸

默认使用内置的 `assets/zhouye.jpg`。要用自己的图片，在 profile 的 `cordis.patch.yml`（`$DSH_HOME/profiles/web/cordis.patch.yml`）中用相同 id 覆盖配置：

```yaml
- insert:
    - id: dsh-wallpaper
      name: 'dsh-wallpaper'
      config:
        imagePath: 'D:\\Pictures\\wallpaper.png'
```

支持 png / jpg / jpeg / webp / gif，单图上限 16MB。改完重启 Web Profile。

## 使用

- 右下角控制条：**开/关** 按钮切换壁纸，**滑杆** 调节透明度（0–100%），自动记忆。
- 关闭或透明度为 0 时恢复不透明底色。

## 卸载

```sh
dsh plugin --profile web remove dsh-wallpaper
```

## 开发

```sh
git clone https://github.com/miaoliwen/dsh-wallpaper.git
# 本地调试可直接用本地路径安装：
dsh plugin --profile web add link:D:\vibecoding\dsh-wallpaper
```

## License

MIT

## 素材说明

插件默认壁纸 `assets/zhouye.jpg` 是作者个人使用的第三方壁纸图片（原文件名「【哲风壁纸】ins风-周也.png」，实际为 JPEG 格式），版权归原版权方所有，**不随 MIT 许可分发**`assets/zhouye.jpg` 是作者个人使用的第三方壁纸图片（原文件名「【哲风壁纸】ins风-周也.png」，实际为 JPEG 格式），版权归原版权方所有，**不随 MIT 许可分发**。`assets/sample.png` 为程序生成的备用示例壁纸，无版权问题。
