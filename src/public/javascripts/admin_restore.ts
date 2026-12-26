declare const competitionId:string;
interface RestoreJob {state:string;reason?:string;competition:string}
interface RestoreScope extends angular.IScope {competitionId:string;competition:CompetitionSummary;job:RestoreJob|null;f?:BrowserUploadFile<{jobId:string}>|null;errFile?:UploadValidationError;uploading:boolean;errorMsg:string;go(path:string):void;upload(file:BrowserUploadFile<{jobId:string}>|null,errFiles?:UploadValidationError[]):void;statusIcon(status:string):string;statusColour(status:string):string;firstUpper(text?:string):string|undefined}
var app = angular.module("AdminRestore", ['ngTouch','pascalprecht.translate', 'ngCookies', 'ngFileUpload']);
app.controller("AdminRestoreController", ['$scope', '$http', '$translate', 'Upload', function ($scope: RestoreScope, $http: angular.IHttpService, $translate: angular.translate.ITranslateService, Upload: angular.angularFileUpload.IUploadService) {
    let trans: Record<string,string> = {};
    function loadTranslation(tag: string){
        $translate(`admin.restore.js.${tag}`).then(function (val) {
            trans[tag] = val;
        }, function (translationId) {
        // = translationId;
        });
    }
    loadTranslation("complete");
    
    $scope.competitionId = competitionId
    $scope.job = null;

    $http.get<CompetitionSummary>("/api/competitions/" + competitionId).then(function (response) {
            $scope.competition = response.data
        })

    
    $scope.go = function (path: string) {
        window.location.href = path
    }

    function updateJobStatus(jobId: string){
        $http.get<RestoreJob>("/api/backup/job/" + jobId).then(function (response) {
            $scope.job = response.data
            if($scope.job.state == "completed"){
                Swal.fire({
                    type: 'success',
                    html: trans["complete"]
                }).then((result) => {
                    $scope.go(`/admin/${$scope.job!.competition}`);
                })
            }else if($scope.job.state == "failed"){
                Swal.fire({
                    type: 'error',
                    html: $scope.job.reason
                });
            }else{
                setTimeout(updateJobStatus, 1000, jobId);
            }
        })
    }

    $scope.statusIcon = function(status: string){
        switch(status){
            case 'completed':
                return "fa-check";
            case 'failed':
                return "fa-times";
            case 'delayed':
                return "fa-clock";
            case 'active':
                return "fa-spinner fa-spin";
            case 'waiting':
                return "fa-hourglass-half";
            case 'paused':
                return "fa-pause";
            case 'stuck':
                return "fa-layer-group";
        }
        return "fa-ellipsis-h";
    }

    $scope.statusColour = function(status: string){
        switch(status){
            case 'completed':
                return "badge-success";
            case 'failed':
                return "badge-danger";
            case 'delayed':
                return "badge-warning";
            case 'active':
                return "badge-primary";
            case 'waiting':
                return "badge-secondary";
            case 'paused':
                return "badge-secondary";
            case 'stuck':
                return "badge-warning";
        }
        return "badge-secondary";
    }

    $scope.firstUpper = function(text?: string){
        if(!text) return;
        return text.substring(0, 1).toUpperCase() + text.substring(1);
    }

    $scope.upload = function(file: BrowserUploadFile<{jobId:string}>|null, errFiles?: UploadValidationError[]) {
        $scope.f = file;
        $scope.errFile = errFiles && errFiles[0];
        if($scope.errFile){
            Swal.fire({
                type: 'error',
                title: "Error",
                html: $scope.errFile.$error + ' : ' + $scope.errFile.$errorParam
            })
        }
        if (file) {
            $scope.uploading = true;
            file.upload = Upload.upload<{jobId:string}>({
                url: `/api/backup/restore`,
                method: 'POST',
                data: {file: file}
            });

            file.upload.then(function (response) {
                delete $scope.f;
                updateJobStatus(response.data.jobId);
                    
            }, function (response: BrowserHttpError) {
                if (response.status > 0){
                    $scope.errorMsg = response.status + ': ' + response.data.msg;
                     Swal.fire({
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
