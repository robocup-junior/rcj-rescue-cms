declare const competitionId:string,teamId:string,token:string,leagueTeam:string,isTeam:boolean,isMyPage:boolean;
interface CabinetFile {name:string;folder:string;type?:string}
interface CabinetScope extends angular.IScope {competitionId:string;teamId:string;token:string;files:CabinetFile[];loading:boolean;leagues:LeagueSummary[];competition:CompetitionSummary;team:TeamSummary;cabinetName:string;f?:BrowserUploadFile<{msg:string}>|null;errFile?:UploadValidationError;uploading:boolean;errorMsg:string;go(path:string):void;getLeagueName(id:string):string;download(file:CabinetFile):false;fileIcon(type:string|null):string;upload(file:BrowserUploadFile<{msg:string}>|null,errFiles:UploadValidationError[]):void;delete(file:CabinetFile):void}
var app = angular.module("CabinetFile", ['ngTouch','ngAnimate', 'pascalprecht.translate', 'ngCookies', 'ngFileUpload']);

app.controller("CabinetFileController", ['$scope', '$http', '$translate', 'Upload', function ($scope: CabinetScope, $http: angular.IHttpService, $translate: angular.translate.ITranslateService, Upload: angular.angularFileUpload.IUploadService) {
    const Toast = Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 3000
    });

    let upload_mes:string|undefined;
    $translate('document.uploaded').then(function (val) {
        upload_mes = val;
    }, function (translationId) {
    // = translationId;
    });

    let trans:Record<string,string> = {};
    function loadTranslation(tag:string){
        $translate(`cabinet.js.${tag}`).then(function (val) {
            trans[tag] = val;
        }, function (translationId) {
        // = translationId;
        });
    }

    loadTranslation("delAsk");
    loadTranslation("delConfirm");
    loadTranslation("delComplete");
    loadTranslation("delCompleteMes");
    loadTranslation("delConfirmButton");
    loadTranslation("delCancelButton");


    
    $scope.competitionId = competitionId;
    $scope.teamId = teamId;
    $scope.token = token;
    $scope.files = [];
    $scope.loading = true;

    $scope.go = function (path) {
        window.location.href = path
    }

    $scope.getLeagueName = function (id){
        return($scope.leagues.find(l => l.id === id)!.name)
    }

    $http.get<LeagueSummary[]>("/api/competitions/leagues").then(function (response) {
        $scope.leagues = response.data
        $http.get<CompetitionSummary>("/api/competitions/" + competitionId).then(function (response) {
            $scope.competition = response.data
        })
        if(isTeam){
            $http.get<TeamSummary>(`/api/teams/${leagueTeam}`).then(function (response) {
                $scope.team = response.data
                $scope.cabinetName = $scope.team.name;
                updateFiles();
            })
        }else{
            $scope.cabinetName = $scope.getLeagueName(leagueTeam);
            updateFiles();
        }
    })

    function updateFiles(){
        if(isMyPage){
            $http.get<CabinetFile[]>(`/api/cabinet/${competitionId}/files/${teamId}/${token}/${$scope.team.league}`).then(function (response) {
                $scope.files = response.data
                for(let f of $scope.files){
                    f.folder = $scope.team.league;
                }
                $http.get<CabinetFile[]>(`/api/cabinet/${competitionId}/files/${teamId}/${token}/${$scope.team._id}`).then(function (response) {
                    let files = response.data
                    for(let f of files){
                        f.folder = $scope.team._id;
                    }
                    $scope.files = $scope.files.concat(files);
                    $scope.loading = false;
                }, function(){
                    $scope.loading = false;
                })
            }, function(){
                $scope.loading = false;
            })
        }else{
            $http.get<CabinetFile[]>(`/api/cabinet/${competitionId}/files/${teamId}/${token}/${leagueTeam}`).then(function (response) {
                $scope.files = response.data
                for(let f of $scope.files){
                    f.folder = leagueTeam;
                }
                $scope.loading = false;
            }, function(){
                $scope.loading = false;
            })
        }
    }
    

    $scope.download = function(file){
        let  alink = document.createElement('a');
        alink.download = file.name;
        alink.href = `/api/cabinet/${competitionId}/file/${teamId}/${token}/${encodeURIComponent(file.folder)}/${encodeURIComponent(file.name)}`;
        alink.click();
        return false;
    }
    

    $scope.fileIcon = function(type){
        if(type == null) return "fa-file";
        switch(type){
            case 'text/plain':
                return "fa-file-alt";
            case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
                return "fa-file-word";
            case 'application/pdf':
                return "fa-file-pdf";
            case 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
                return "fa-file-excel";
            case 'application/vnd.openxmlformats-officedocument.presentationml.presentation':
                return "fa-file-powerpoint"
            case 'application/zip':
                return "fa-file-archive";
        }
        if(type.includes("video")) return "fa-file-video";
        if(type.includes("image")) return "fa-file-image";
        return "fa-file";
    }

    $scope.upload = function(file, errFiles) {
        $scope.f = file;
        $scope.errFile = errFiles && errFiles[0];
        if($scope.errFile){
            Toast.fire({
                type: 'error',
                title: "Error",
                html: $scope.errFile.$error + ' : ' + $scope.errFile.$errorParam
            })
        }
        if (file) {
            $scope.uploading = true;
            file.upload = Upload.upload<{msg:string}>({
                method:"POST",
                url: `/api/cabinet/${competitionId}/upload/${leagueTeam}`,
                data: {file: file}
            });

            file.upload.then(function (response) {
                    updateFiles();
                    file.result = response.data;
                    Toast.fire({
                        type: 'success',
                        title: upload_mes
                    })
                    delete $scope.f;
            }, function (response: BrowserHttpError) {
                if (response.status > 0){
                    $scope.errorMsg = response.status + ': ' + response.data.msg;
                     Toast.fire({
                        type: 'error',
                        title: "Error: " + response.statusText,
                        html: response.data.msg
                    })
                }
            }, function (evt) {
                file.progress = Math.min(100, Math.floor(100.0 *
                                         evt.loaded / evt.total));
            });
        }   
    }

    $scope.delete = function(file){
        Swal.fire({
            title: trans['delAsk'],
            html: `${trans['delConfirm']}<br><strong>${file.name}</strong>`,
            type: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: trans['delConfirmButton'],
            cancelButtonText: trans['delCancelButton']
            }).then((result) => {
            if (result.value) {
                $http.delete(`/api/cabinet/${competitionId}/file/${encodeURIComponent(file.folder)}/${encodeURIComponent(file.name)}`).then(function (response) {
                    Swal.fire(
                        trans['delComplete'],
                        `${file.name} ${trans['delCompleteMes']}`,
                        'success'
                    )
                    updateFiles();
                }, function (response: BrowserHttpError) {
                    Swal.fire(
                        'Oops...',
                        response.data.msg,
                        'error'
                    )
                    updateFiles();
                });
            }
        })  
    }
}])

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
