# Ergänzt das von `cap add ios` erzeugte Xcode-Projekt um:
#  - das eigene Plugin (Widget-Daten + Symbol-Wechsel) und die alternativen App-Symbole
#  - die Widget-Erweiterung „LiftRankWidget“ (WidgetKit) samt Einbettung in die App
# Läuft auf macOS (Gem `xcodeproj` ist mit CocoaPods vorinstalliert, z. B. auf GitHub-Runnern). Idempotent.
require 'xcodeproj'

PROJECT = 'ios/App/App.xcodeproj'
APP_ID = ENV.fetch('LR_APP_ID', 'de.liftrank.app')
WIDGET = 'LiftRankWidget'

proj = Xcodeproj::Project.open(PROJECT)
app = proj.targets.find { |t| t.name == 'App' } or abort('Ziel "App" nicht gefunden')

def ref(group, name)
  group.files.find { |f| f.path == name || f.display_name == name } || group.new_file(name)
end

# ---------------------------------------------------------------- App-Ziel
app_group = proj.main_group.find_subpath('App', false) or abort('Gruppe "App" nicht gefunden')
sources = app.source_build_phase
resources = app.resources_build_phase

%w[LRShared.swift LiftRankNativePlugin.swift MainViewController.swift].each do |f|
  r = ref(app_group, f)
  sources.add_file_reference(r, true) unless sources.files_references.include?(r)
end
Dir.glob('ios/App/App/icon-*@[23]x.png').sort.each do |path|
  r = ref(app_group, File.basename(path))
  resources.add_file_reference(r, true) unless resources.files_references.include?(r)
end

app.build_configurations.each do |c|
  c.build_settings['CODE_SIGN_ENTITLEMENTS'] = 'App/App.entitlements'
end

# ---------------------------------------------------------------- Widget-Ziel
unless proj.targets.any? { |t| t.name == WIDGET }
  wt = proj.new_target(:app_extension, WIDGET, :ios, '17.0')
  wgroup = proj.main_group.find_subpath(WIDGET, true)
  wgroup.path = WIDGET

  %w[LiftRankWidget.swift LRShared.swift].each do |f|
    wt.source_build_phase.add_file_reference(ref(wgroup, f), true)
  end
  ref(wgroup, 'Info.plist')
  ref(wgroup, 'LiftRankWidget.entitlements')

  main = app.build_configurations.first.build_settings
  wt.build_configurations.each do |c|
    s = c.build_settings
    s['PRODUCT_BUNDLE_IDENTIFIER'] = "#{APP_ID}.widget"
    s['PRODUCT_NAME'] = '$(TARGET_NAME)'
    s['INFOPLIST_FILE'] = "#{WIDGET}/Info.plist"
    s['CODE_SIGN_ENTITLEMENTS'] = "#{WIDGET}/LiftRankWidget.entitlements"
    s['SWIFT_VERSION'] = '5.0'
    s['IPHONEOS_DEPLOYMENT_TARGET'] = '17.0'
    s['TARGETED_DEVICE_FAMILY'] = '1'
    s['SKIP_INSTALL'] = 'YES'
    s['GENERATE_INFOPLIST_FILE'] = 'NO'
    s['MARKETING_VERSION'] = main['MARKETING_VERSION'] || '1.0'
    s['CURRENT_PROJECT_VERSION'] = main['CURRENT_PROJECT_VERSION'] || '1'
    s['LD_RUNPATH_SEARCH_PATHS'] = ['$(inherited)', '@executable_path/Frameworks', '@executable_path/../../Frameworks']
    s['CODE_SIGN_STYLE'] = 'Automatic'
  end

  app.add_dependency(wt)
  embed = app.new_copy_files_build_phase('Embed Foundation Extensions')
  embed.symbol_dst_subfolder_spec = :plug_ins
  bf = embed.add_file_reference(wt.product_reference, true)
  bf.settings = { 'ATTRIBUTES' => ['RemoveHeadersOnCopy'] }
end

proj.save
puts "✓ Xcode-Projekt ergänzt (Plugin, Symbole, #{WIDGET})"
