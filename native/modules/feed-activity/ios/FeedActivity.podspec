Pod::Spec.new do |s|
  s.name           = 'FeedActivity'
  s.version        = '1.0.0'
  s.summary        = 'Live Activity for the feed timer'
  s.description    = 'Starts/ends an ActivityKit Live Activity for a running feed.'
  s.author         = ''
  s.homepage       = 'https://tivona.me'
  s.license        = { :type => 'MIT' }
  s.platforms      = { :ios => '16.2' }
  s.source         = { :git => '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
