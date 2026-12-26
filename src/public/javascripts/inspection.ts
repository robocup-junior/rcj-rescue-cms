declare const competitionId:string;
declare const teamId:string;
interface InspectionPhoto {fileName:string;loaded?:boolean;f?:BrowserUploadFile<unknown>|null;errFile?:UploadValidationError;uploading?:boolean;errorMsg?:string}
interface InspectionScope extends angular.IScope {competitionId:string;teamId:string;updateTime:number;competition:CompetitionSummary;team:TeamSummary & {inspected:boolean};teamPhoto:InspectionPhoto;robotPhoto:InspectionPhoto;go(path:string):void;getParam(key:string):string;range(n:number):number[];photoLoaded(name:'teamPhoto'|'robotPhoto',loaded:boolean):void;uploadFiles(question:InspectionPhoto,file:BrowserUploadFile<unknown>|null,errFiles?:UploadValidationError[]):void}
var app = angular.module("Inspection", ['ngTouch', 'pascalprecht.translate', 'ngCookies', 'ngFileUpload', 'ngAlertify', 'pascalprecht.translate']);
app.controller("InspectionController", ['$scope', '$http', 'Upload', '$timeout', 'alertify', '$translate', function ($scope: InspectionScope, $http: angular.IHttpService, Upload: angular.angularFileUpload.IUploadService, $timeout: angular.ITimeoutService, alertify: unknown, $translate: angular.translate.ITranslateService) {
    const Toast = Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 3000
    });

    let upload_mes: string | undefined;
    $translate('document.uploaded').then(function (val) {
        upload_mes = val;
    }, function (translationId) {
    // = translationId;
    });

    
    $scope.competitionId = competitionId;
    $scope.teamId = teamId;
    $scope.updateTime = 0;

    $http.get<CompetitionSummary>("/api/competitions/" + competitionId).then(function (response) {
        $scope.competition = response.data
    })

    $http.get<TeamSummary & {inspected:boolean}>("/api/competitions/" + competitionId + "/teams/" + teamId).then(function (response) {
        $scope.team = response.data;
        const keys = ['document.inspection.swipeToInspect', 'document.inspection.swipeToCancel',
            'document.inspection.completed', 'document.inspection.canceled'];
        // Start the slider once its texts are translated (a missing key falls back to the key itself)
        $translate(keys).then(initSlider, initSlider);
    })

    function initSlider(text: Record<string,string>) {
        const setInspected = (inspected: boolean) => function () {
            $http.put("/api/teams/" + competitionId + "/" + teamId, {
                inspected: inspected
            }).then(function (response) {
                $scope.go('/home/' + competitionId + '/teams');
            })
        };
        if ($scope.team.inspected) {
            $("#slider-cancel").slideToUnlock({
                lockText: text['document.inspection.swipeToCancel'],
                unlockText: text['document.inspection.canceled'],
                unlockfn: setInspected(false)
            });
        } else {
            $("#slider-inspected").slideToUnlock({
                lockText: text['document.inspection.swipeToInspect'],
                unlockText: text['document.inspection.completed'],
                unlockfn: setInspected(true)
            });
        }
    }

    $scope.go = function (path: string) {
        // Only to a page of this site: the path may be the ?return= of a link anyone could have made
        var url = new URL(path, location.href);
        if (url.origin !== location.origin) return;
        window.location.href = url.pathname + url.search + url.hash;
    }

    $scope.getParam = function (key: string) {
        var str = location.search.split("?");
        if (str.length < 2) {
            return "";
        }

        var params = str[1].split("&");
        for (var i = 0; i < params.length; i++) {
            var keyVal = params[i].split("=");
            if (keyVal[0] == key && keyVal.length == 2) {
                return decodeURIComponent(keyVal[1]);
            }
        }
        return "";
    }

    $scope.range = function (n: number) {
        var arr = [];
        for (var i = 0; i < n; ++i) arr.push(i);

        return arr;
    }

    $scope.teamPhoto = {fileName: "teamPhoto"};
    $scope.robotPhoto = {fileName: "robotPhoto"};

    // Called from the photo <img> onload/onerror to switch between the photo and the placeholder
    $scope.photoLoaded = function (name: 'teamPhoto'|'robotPhoto', loaded: boolean) {
        $scope.$applyAsync(function () {
            $scope[name].loaded = loaded;
        });
    };

    $scope.uploadFiles = function(question: InspectionPhoto, file: BrowserUploadFile<unknown>|null, errFiles?: UploadValidationError[]) {
        question.f = file;
        question.errFile = errFiles && errFiles[0];
        if(question.errFile){
            Toast.fire({
                type: 'error',
                title: "Error",
                html: question.errFile.$error + ' : ' + question.errFile.$errorParam
            })
        }
        if (file) {
            question.uploading = true;
            file.upload = Upload.upload<unknown>({
                url: '/api/document/inspection/files/' + teamId + '/' + question.fileName,
                method: 'POST',
                data: {file: file}
            });

            file.upload.then(function (response) {
                $timeout(function () {
                    $scope.updateTime = new Date().getTime()/1000;
                    file.result = response.data;
                    Toast.fire({
                        type: 'success',
                        title: upload_mes
                    })
                    delete question.f;
                });
            }, function (response: BrowserHttpError) {
                if (response.status > 0){
                     question.errorMsg = response.status + ': ' + response.data.msg;
                     Toast.fire({
                        type: 'error',
                        title: "Error: " + response.statusText,
                        html: response.data.msg
                    })
                }
            }, function (evt) {
                file.progress = Math.min(100, parseInt(String(100.0 *
                                         evt.loaded / evt.total)));
            });
        }   
    }
    
}])

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
