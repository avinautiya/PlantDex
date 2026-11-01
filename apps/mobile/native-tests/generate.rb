require 'fileutils'
require 'xcodeproj'

# This project deliberately has no target application dependency: XCTest
# launches com.plantdex.mobile, already installed from the real Release build.
destination = ARGV.fetch(0, '/private/tmp/plantdex-ui-smoke')
FileUtils.mkdir_p(destination)
project_path = File.join(destination, 'PlantDexSmoke.xcodeproj')
abort "Refusing to replace existing test project: #{project_path}" if File.exist?(project_path)
project = Xcodeproj::Project.new(project_path)
project.root_object.attributes['LastUpgradeCheck'] = '2630'
target = project.new_target(:ui_test_bundle, 'PlantDexSmoke', :ios, '16.4')
source = project.main_group.new_file(File.expand_path('PlantDexSmoke.swift', __dir__))
target.source_build_phase.add_file_reference(source)
target.build_configurations.each do |configuration|
  configuration.build_settings.merge!({
    'PRODUCT_BUNDLE_IDENTIFIER' => 'com.plantdex.mobile.smoke-tests',
    'PRODUCT_NAME' => '$(TARGET_NAME)',
    'SWIFT_VERSION' => '5.0',
    'GENERATE_INFOPLIST_FILE' => 'YES',
    'IPHONEOS_DEPLOYMENT_TARGET' => '16.4',
    'TARGETED_DEVICE_FAMILY' => '1,2',
    'CODE_SIGNING_ALLOWED' => 'NO',
    'SWIFT_OPTIMIZATION_LEVEL' => '-Onone',
    'ENABLE_TESTABILITY' => 'YES',
    'LD_RUNPATH_SEARCH_PATHS' => ['$(inherited)', '@executable_path/Frameworks', '@loader_path/Frameworks']
  })
end
project.save
scheme = Xcodeproj::XCScheme.new
scheme.configure_with_targets(nil, target)
scheme.test_action.build_configuration = 'Debug'
scheme.save_as(project_path, 'PlantDexSmoke', true)
puts project_path
