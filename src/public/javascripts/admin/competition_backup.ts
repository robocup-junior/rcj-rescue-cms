declare const competitionId:string;
interface BackupScope extends angular.IScope {competitionId:string;competition?:CompetitionSummary;job:BackupJob|null;backedup:BackupArchive[];go(path:string):void;open(path:string):void;time(time:number):string;exeBackup(fullBackup:boolean):void;statusIcon(status:string):string;statusColour(status:string):string;firstUpper(text?:string):string|undefined;download(name:string):void;delete(name:string):Promise<void>}
interface BackupJob {state:string;reason?:string;progress?:number}
interface BackupArchive {name:string;time:number;auto:boolean}
var app = angular.module("AdminBackup", ['ngTouch','pascalprecht.translate', 'ngCookies']);
app.controller("AdminBackupController", ['$scope', '$http', '$translate', function ($scope: BackupScope, $http: angular.IHttpService, $translate: angular.translate.ITranslateService) {
    $scope.competitionId = competitionId;
    $scope.job = null;
    let trans: Record<string,string> = {};
    function loadTranslation(tag: string){
        $translate(`admin.backup.js.${tag}`).then(function (val) {
            trans[tag] = val;
        }, function (translationId) {
        // = translationId;
        });
    }

    loadTranslation("complete");

    $http.get<CompetitionSummary>("/api/competitions/" + competitionId).then(function (response) {
        $scope.competition = response.data
    })

    function updateList(){
        $http.get<BackupArchive[]>("/api/backup/list/" + competitionId).then(function (response) {
            $scope.backedup = response.data
        })
    }
    updateList();
    
    $scope.go = function (path: string) {
        window.location.href = path
    }

    $scope.open = function (path: string){
        window.open(path, "_blank");
    }

    $scope.time = function(time: number){
        let options: Intl.DateTimeFormatOptions = {year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric"};
        return(new Intl.DateTimeFormat(navigator.language, options).format(time*1000));
    }

    $scope.exeBackup = function (fullBackup: boolean) {
        $http.post<{jobId:string}>('/api/backup/'+$scope.competitionId, {fullBackup}).then(function (response) {
            updateJobStatus(response.data.jobId);
        }, function (error: BrowserHttpError) {
            Swal.close()
            Swal({
                type: 'error',
                title: "ERROR",
                html: error.data.msg
            })
        })
    }

    function updateJobStatus(jobId: string){
        $http.get<BackupJob>("/api/backup/job/" + jobId).then(function (response) {
            $scope.job = response.data
            if($scope.job.state == "completed"){
                Swal({
                    type: 'success',
                    html: trans["complete"]
                })
                updateList();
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
                return "fa-spinner fa-pulse";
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

    $scope.download = function(name: string){
        window.open(`/api/backup/archive/${$scope.competitionId}/${name}`)
    }

    $scope.delete = async function (name: string) {
        const {
            value: operation
        } = await swal({
            title: "Remove this back up?",
            text: "Are you sure you want to remove the back up: " + name + '?',
            type: "warning",
            showCancelButton: true,
            confirmButtonText: "Yes, delete it!",
            confirmButtonColor: "#ec6c62",
            input: 'text',
            inputPlaceholder: 'Enter "DELETE" here',
            inputValidator: (value) => {
                return value != 'DELETE' && 'You need to type "DELETE" !'
            }
        })

        if (operation) {
            $http.delete(`/api/backup/archive/${$scope.competitionId}/${name}`).then(function (response) {
                updateList()
            }, function (error: BrowserHttpError) {
                console.log(error)
            })
        }
    }

}])

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
