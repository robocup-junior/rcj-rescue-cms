interface SignageScope extends angular.IScope {signs?:SignageSummary[];removeSig(sig:SignageSummary):void;go(path:string):void}
var app = angular.module("SignageSetting", ['ngTouch','pascalprecht.translate', 'ngCookies']);
app.controller("SignageSettingController", ['$scope', '$http', function ($scope: SignageScope, $http: angular.IHttpService) {
  
  updateSignageList()
    
  $scope.removeSig = function (sig: SignageSummary) {
    if (confirm("Are you sure you want to remove the signage setting: " + sig.name + '?')) {
      $http.delete("/api/signage/" + sig._id).then(function (response) {
        console.log(response)
        updateSignageList()
      }, function (error: BrowserHttpError) {
        console.log(error)
      })
    }
  }
  
  function updateSignageList() {
    $http.get<SignageSummary[]>("/api/signage/").then(function (response) {
      console.log(response)
      $scope.signs = response.data
    })
  }
    
    $scope.go = function (path: string) {
        window.location.href = path
    }
}])
// Type-only file boundary; the asset builder retains classic-script globals.
export {};
