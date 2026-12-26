interface ShortRecord extends NamedRecord {shorted:string;transfer:string}
interface ShortScope extends angular.IScope {name:string;urlHead:string;short?:string;transfer?:string;list?:ShortRecord[];set():void;del(id:string):void;go(path:string):void}
// register the directive with your app module
var app = angular.module('AdminShort', ['ngTouch','ngAnimate', 'ui.bootstrap', 'pascalprecht.translate', 'ngCookies']);

// function referenced by the drop target
app.controller('AdminShortController', ['$scope', '$uibModal', '$log', '$http', '$translate', function ($scope: ShortScope, $uibModal: angular.ui.bootstrap.IModalService, $log: angular.ILogService, $http: angular.IHttpService, $translate: angular.translate.ITranslateService) {

    getSettingList();

    $scope.name = "Awesome Testbana";
    $scope.urlHead = window.location.protocol + "//" + document.domain + "/s/"

    $scope.set = function(){
        if($scope.name && $scope.short && $scope.transfer){

            let data = {
                name: $scope.name,
                shorted: $scope.short,
                transfer: $scope.transfer
            }

            $http.post("/api/short", data).then(function (response) {
                getSettingList();
            }, function (response: BrowserHttpError) {
                console.log("Error: " + response.statusText);
                alert(response.data.msg);
            });

        }else{
            swal("Oops!", "Please check inputs", "error");
        }


    }

    $scope.del = function(id: string){
        $http.delete("/api/short/" + id).then(function (response) {
            getSettingList();
        }, function (response: BrowserHttpError) {
            console.log("Error: " + response.statusText);
            alert(response.data.msg);
        });


    }


    function getSettingList() {
        $http.get<ShortRecord[]>("/api/short").then(function (response) {
            $scope.list = response.data;
        }, function (response: BrowserHttpError) {
            console.log("Error: " + response.statusText);
            alert(response.data.msg);
        });
    }
    

    
    $scope.go = function (path: string) {
        window.location.href = path
    }




}]);



// Type-only file boundary; the asset builder retains classic-script globals.
export {};
