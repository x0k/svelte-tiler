{
  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs?ref=nixos-26.11";
    mk.url = "github:x0k/mk";
  };
  outputs =
    {
      self,
      nixpkgs,
      mk,
    }:
    let
      system = "x86_64-linux";
      pkgs = import nixpkgs { inherit system; };

      # Playwright browsers dir laid out the way playwright 1.66 expects
      # (revisions from playwright-core's browsers.json — bump together with
      # the `playwright` dependency in package.json). Both Chromium entries
      # wrap the same nixpkgs Chromium — the headless shell is only a
      # different entry point into it — so everything (browser, driver libs,
      # ffmpeg) comes from the one pinned nixpkgs and there is no browser
      # download.
      playwrightBrowsers =
        let
          chromiumRevision = "1259";
          ffmpegRevision = "1013";
          fontconfig = pkgs.makeFontsConf {
            fontDirectories = [ ];
          };
          wrapChromium =
            entry:
            "${pkgs.chromium}/bin/chromium $out/${entry}"
            + " --set SSL_CERT_FILE /etc/ssl/certs/ca-bundle.crt"
            + " --set FONTCONFIG_FILE ${fontconfig}";
        in
        pkgs.runCommand "playwright-browsers-chromium"
          {
            nativeBuildInputs = [ pkgs.makeWrapper ];
          }
          ''
            makeWrapper ${wrapChromium "chromium-${chromiumRevision}/chrome-linux64/chrome"}
            makeWrapper ${wrapChromium "chromium_headless_shell-${chromiumRevision}/chrome-headless-shell-linux64/chrome-headless-shell"}
            mkdir -p $out/ffmpeg-${ffmpegRevision}
            ln -s ${pkgs.ffmpeg}/bin/ffmpeg $out/ffmpeg-${ffmpegRevision}/ffmpeg-linux
          '';
    in
    {
      devShells.${system} = {
        default = pkgs.mkShell {
          nativeBuildInputs = [
            playwrightBrowsers
          ];
          buildInputs = [
            mk.packages.${system}.default
            pkgs.nodejs_24
            pkgs.pnpm
          ];
          shellHook = ''
            export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
            export PLAYWRIGHT_BROWSERS_PATH=${playwrightBrowsers}
            source <(COMPLETE=''${SHELL##*/} mk)
          '';
        };
      };
    };
}
